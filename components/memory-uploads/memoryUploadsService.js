const crypto = require('crypto');
const logger = require('../../middleware/logger');
const {
  ValidationError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
} = require('../../middleware/errorHandling/customErrors');// Pfad anpassen
const { getStorageLimitBytes } = require('../../config/storageLimits');
const storage = require('./memoryUploadsStorage');
const dl = require('./memoryUploadsDatalink');

const STORAGE_URL_PREFIX = 'https://firebasestorage.googleapis.com/';

const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ── Helpers ──────────────────────────────────────────────────────────────────

/** 404 if the memory doesn't exist, 403 if the user isn't creator/member. */
const assertMemoryAccess = async (conn, memoryId, userId) => {
  if (await dl.canUserAccessMemoryDb(conn, memoryId, userId)) return;
  if (!(await dl.memoryExistsDb(conn, memoryId))) {
    throw new NotFoundError('Memory not found', { code: 'MEMORY_NOT_FOUND' });
  }
  throw new ForbiddenError('No permission for this memory');
};

const lockUserOrThrow = async (conn, userId) => {
  const user = await dl.lockUserStorageDb(conn, userId);
  if (!user) throw new NotFoundError('User not found', { code: 'USER_NOT_FOUND' });
  return user;
};

/** Paths must follow the scheme the frontend uses – prevents registering foreign files. */
const assertValidPaths = (memoryId, { clientId, storagePath, thumbPath, downloadUrl, thumbUrl }) => {
  const originalPattern = new RegExp(`^memories/${escapeRegExp(memoryId)}/${escapeRegExp(clientId)}\\.[a-z0-9]{2,5}$`);
  if (!originalPattern.test(storagePath)) throw new ValidationError('Invalid storagePath', { code: 'INVALID_PATH' });
  if (thumbPath !== `memories/${memoryId}/thumbs/${clientId}.jpg`) {
    throw new ValidationError('Invalid thumbPath', { code: 'INVALID_PATH' });
  }

  const urlMatches = (url, path) => url.startsWith(STORAGE_URL_PREFIX) && url.includes(encodeURIComponent(path));
  if (!urlMatches(downloadUrl, storagePath)) throw new ValidationError('Invalid downloadUrl', { code: 'INVALID_URL' });
  if (!urlMatches(thumbUrl, thumbPath)) throw new ValidationError('Invalid thumbUrl', { code: 'INVALID_URL' });
};

/** Reads the real objects from Storage and checks they belong to the uploader. */
const verifyStoredObjects = async (userId, storagePath, thumbPath) => {
  const [original, thumb] = await Promise.all([storage.statObject(storagePath), storage.statObject(thumbPath)]);
  if (!original || !thumb) throw new ValidationError('Uploaded file not found in storage', { code: 'FILE_MISSING' });

  if (original.customMetadata.userId !== userId || thumb.customMetadata.userId !== userId) {
    throw new ForbiddenError('File was uploaded by another user');
  }
  if (!original.contentType?.startsWith('image/')) {
    throw new ValidationError('Only images are allowed', { code: 'INVALID_TYPE' });
  }
  // Storage metadata returns size as a string → always convert
  return { originalSize: Number(original.size), thumbSize: Number(thumb.size), contentType: original.contentType };
};

// ── Reusable transaction building blocks (also used by memory-create) ────────

/**
 * Locks the user row and checks used + reserved + expected <= plan limit.
 * Call this BEFORE other writes in the transaction (lock order: user first).
 * @returns {{ storageUsedBytes: number }} usage incl. the new reservation
 */
const reserveQuota = async (conn, userId, expectedBytes) => {
  if (!Number.isSafeInteger(expectedBytes) || expectedBytes < 0) {
    throw new ValidationError('Invalid upload size', { code: 'INVALID_UPLOAD_SIZE' });
  }

  const user = await lockUserOrThrow(conn, userId);
  const limit = getStorageLimitBytes(user.accountType);
  const reserved = Number(await dl.sumActiveReservationsDb(conn, userId));
  const total = Number(user.usedBytes) + reserved + expectedBytes;

  if (total > limit) throw new ConflictError('Not enough storage left', { code: 'STORAGE_FULL' });
  return { storageUsedBytes: total };
};

/** Inserts the session row. Call after reserveQuota() in the same transaction. */
const openUploadSession = async (conn, { memoryId, userId, expectedFileCount, expectedBytes }) => {
  const sessionId = crypto.randomUUID();
  await dl.insertUploadSessionDb(conn, {
    sessionId,
    memoryId,
    userId,
    expectedFileCount,
    reservedBytes: expectedBytes,
  });
  return sessionId;
};

// ── Use cases ────────────────────────────────────────────────────────────────

/**
 * Reserves storage for an upload batch to an EXISTING memory.
 * 409 STORAGE_FULL if used + other reservations + expected > limit.
 */
const createUploadSession = async (memoryId, userId, { expectedFileCount, expectedBytes }) => {
  // Housekeeping – not required for correctness (quota ignores expired sessions).
  // Fire-and-forget: never reaches errorHandler, so it is logged here.
  dl.expireStaleUploadSessionsDb().catch((err) =>
    logger.warn({ reason: err.message }, 'Expiring stale upload sessions failed'));

  return dl.withTransaction(async (conn) => {
    await assertMemoryAccess(conn, memoryId, userId);
    const quota = await reserveQuota(conn, userId, expectedBytes);
    const uploadSessionId = await openUploadSession(conn, { memoryId, userId, expectedFileCount, expectedBytes });
    return { uploadSessionId, storageUsedBytes: quota.storageUsedBytes };
  });
};

/**
 * Registers one uploaded photo. Idempotent per (memoryId, clientId):
 * a retry after a lost response returns the existing photo without counting twice.
 */
const registerPhoto = async (memoryId, userId, body) => {
  assertValidPaths(memoryId, body);

  // Outside the transaction: network calls to Storage shouldn't hold DB locks.
  const stored = await verifyStoredObjects(userId, body.storagePath, body.thumbPath);
  const totalBytes = stored.originalSize + stored.thumbSize;

  return dl.withTransaction(async (conn) => {
    await assertMemoryAccess(conn, memoryId, userId);

    // Lock order: user → session
    const user = await lockUserOrThrow(conn, userId);
    const session = await dl.lockUploadSessionDb(conn, body.uploadSessionId, memoryId);
    if (!session) throw new NotFoundError('Upload session not found', { code: 'SESSION_NOT_FOUND' });
    if (session.userId !== userId) throw new ForbiddenError('Upload session belongs to another user');

    // Idempotency check BEFORE the status check: a retry after "complete" must still succeed.
    const existingId = await dl.findPhotoByClientIdDb(conn, memoryId, body.clientId);
    if (existingId) {
      return { photoId: existingId, pictureCount: await dl.getPictureCountDb(conn, memoryId) };
    }

    if (session.status !== 'open' || session.isExpired) {
      throw new ConflictError('Upload session is closed', { code: 'SESSION_CLOSED' });
    }

    // Exceeding the reservation is only allowed if the overall quota still fits.
    const overflow = Math.max(0, session.registeredBytes + totalBytes - session.reservedBytes);
    if (overflow > 0) {
      const limit = getStorageLimitBytes(user.accountType);
      const otherReserved = Number(await dl.sumActiveReservationsDb(conn, userId, session.sessionId));
      if (Number(user.usedBytes) + otherReserved + overflow > limit) {
        throw new ConflictError('Not enough storage left', { code: 'STORAGE_FULL' });
      }
    }

    const photoId = crypto.randomUUID();
    await dl.insertPhotoDb(conn, {
      photoId,
      memoryId,
      clientId: body.clientId,
      uploadSessionId: session.sessionId,
      uploadedBy: userId,
      storagePath: body.storagePath,
      downloadUrl: body.downloadUrl,
      sizeBytes: stored.originalSize, // real size from Storage, not from the client
      thumbPath: body.thumbPath,
      thumbUrl: body.thumbUrl,
      thumbSizeBytes: stored.thumbSize,
      width: body.width,
      height: body.height,
      mimeType: stored.contentType,
      originalFileName: body.originalFileName,
      // Local wall-clock time – stored as-is, no time zone conversion (Phase 4).
      takenAt: body.takenAt ? body.takenAt.replace('T', ' ') : null,
      lat: body.lat ?? null,
      lng: body.lng ?? null,
    });

    await dl.addSessionUsageDb(conn, session.sessionId, totalBytes);
    await dl.addUserStorageDb(conn, userId, totalBytes);
    await dl.incrementPictureCountDb(conn, memoryId, 1);
    if (body.isCover) await dl.setTitlePicDb(conn, memoryId, body.downloadUrl, body.thumbUrl);

    return { photoId, pictureCount: await dl.getPictureCountDb(conn, memoryId) };
  });
};

/**
 * Closes the session (releases the unused reservation) and removes
 * leftovers of canceled uploads from Storage. Idempotent.
 */
const completeUploadSession = async (memoryId, sessionId, userId, { uploadedClientIds, canceledClientIds }) => {
  const result = await dl.withTransaction(async (conn) => {
    const user = await lockUserOrThrow(conn, userId);
    const session = await dl.lockUploadSessionDb(conn, sessionId, memoryId);
    if (!session) throw new NotFoundError('Upload session not found', { code: 'SESSION_NOT_FOUND' });
    if (session.userId !== userId) throw new ForbiddenError('Upload session belongs to another user');

    if (session.status === 'open') await dl.completeUploadSessionDb(conn, sessionId);

    const registered = await dl.countRegisteredClientIdsDb(conn, memoryId, uploadedClientIds);
    const otherReserved = Number(await dl.sumActiveReservationsDb(conn, userId, sessionId));

    return {
      status: registered === uploadedClientIds.length ? 'complete' : 'incomplete',
      storageUsedBytes: Number(user.usedBytes) + otherReserved,
      pictureCount: await dl.getPictureCountDb(conn, memoryId),
    };
  });

  // After commit, best effort: only delete files of canceled ids that were never registered.
  if (canceledClientIds.length > 0) {
    const unregistered = await filterUnregistered(memoryId, canceledClientIds);
    const prefixes = unregistered.flatMap((id) => [`memories/${memoryId}/${id}.`, `memories/${memoryId}/thumbs/${id}.`]);
    storage.deleteByPrefixes(prefixes).catch(() => { /* logged in storage module */ });
  }

  return result;
};

const filterUnregistered = (memoryId, clientIds) =>
  dl.withTransaction(async (conn) => {
    const result = [];
    for (const id of clientIds) {
      if (!(await dl.findPhotoByClientIdDb(conn, memoryId, id))) result.push(id);
    }
    return result;
  });

const listMemoryPhotos = (memoryId, userId) =>
  dl.withTransaction(async (conn) => {
    await assertMemoryAccess(conn, memoryId, userId);
    const rows = await dl.listMemoryPhotosDb(conn, memoryId);
    return rows.map((row) => ({
      photoId: row.photo_id,
      clientId: row.client_id,
      downloadUrl: row.download_url,
      thumbUrl: row.thumb_url,
      width: Number(row.width),
      height: Number(row.height),
      sizeBytes: Number(row.size_bytes),
      mimeType: row.mime_type,
      takenAt: row.taken_at, // "YYYY-MM-DDTHH:mm:ss" or null
      lat: row.lat === null ? null : Number(row.lat),
      lng: row.lng === null ? null : Number(row.lng),
      uploadedBy: row.uploaded_by,
      createdAt: new Date(row.created_at).toISOString(),
      isCover: Boolean(row.is_cover),
    }));
  });

/**
 * Deletes photos: DB rows, storage accounting of each uploader, picture count and
 * – if the cover is affected – picks the next cover. Files are removed from Storage
 * AFTER the commit (a failed file delete never leaves a half-deleted photo in the DB).
 *
 * Rules: the creator may delete every photo, members only their own uploads.
 * Idempotent: ids that no longer exist are ignored.
 */
const deleteMemoryPhotos = async (memoryId, userId, photoIds) => {
  const result = await dl.withTransaction(async (conn) => {
    // Lock order like registerPhoto: users (sorted) → memory → photos
    const owners = await dl.listPhotoOwnersDb(conn, memoryId, photoIds);
    const lockIds = [...new Set([...owners, userId])].sort();
    const users = new Map();
    for (const id of lockIds) users.set(id, await dl.lockUserStorageDb(conn, id));

    const memory = await dl.lockMemoryDb(conn, memoryId);
    if (!memory) throw new NotFoundError('Memory not found', { code: 'MEMORY_NOT_FOUND' });
    await assertMemoryAccess(conn, memoryId, userId);

    const isCreator = String(memory.userId) === userId;
    const photos = await dl.selectPhotosForUpdateDb(conn, memoryId, photoIds);
    if (!isCreator && photos.some((p) => p.uploadedBy !== userId)) {
      throw new ForbiddenError('You can only delete photos you uploaded', { code: 'NOT_PHOTO_OWNER' });
    }

    const freedByUser = new Map();
    if (photos.length > 0) {
      await dl.deletePhotosDb(conn, memoryId, photos.map((p) => p.photoId));

      for (const photo of photos) {
        freedByUser.set(photo.uploadedBy, (freedByUser.get(photo.uploadedBy) ?? 0) + photo.bytes);
      }
      for (const [ownerId, bytes] of freedByUser) {
        if (users.get(ownerId)) await dl.addUserStorageDb(conn, ownerId, -bytes); // owner may be deleted
      }

      await dl.decrementPictureCountDb(conn, memoryId, photos.length);

      if (memory.titlePic && photos.some((p) => p.downloadUrl === memory.titlePic)) {
        const next = await dl.firstRemainingPhotoDb(conn, memoryId);
        await dl.setTitlePicDb(conn, memoryId, next?.download_url ?? '', next?.thumb_url ?? null);
      }
    }

    const me = users.get(userId);
    const reserved = Number(await dl.sumActiveReservationsDb(conn, userId));
    return {
      deletedPhotoIds: photos.map((p) => p.photoId),
      paths: photos.flatMap((p) => [p.storagePath, p.thumbPath]),
      pictureCount: await dl.getPictureCountDb(conn, memoryId),
      coverPhotoId: await dl.currentCoverPhotoIdDb(conn, memoryId),
      storageUsedBytes: me ? Math.max(0, Number(me.usedBytes) - (freedByUser.get(userId) ?? 0)) + reserved : null,
    };
  });

  if (result.paths.length > 0) {
    storage.deleteObjects(result.paths).catch(() => { /* logged in storage module */ });
  }
  const { paths, ...response } = result; // eslint-disable-line no-unused-vars
  return response;
};

/** Creator and members may choose the cover (same as before). */
const setCoverPhoto = (memoryId, userId, photoId) =>
  dl.withTransaction(async (conn) => {
    await assertMemoryAccess(conn, memoryId, userId);
    const photo = await dl.getPhotoDb(conn, memoryId, photoId);
    if (!photo) throw new NotFoundError('Photo not found', { code: 'PHOTO_NOT_FOUND' });
    await dl.setTitlePicDb(conn, memoryId, photo.download_url, photo.thumb_url);
    return { coverPhotoId: photo.photo_id };
  });

/**
 * Transaction building block for memory deletion: removes all photo rows, frees the storage
 * of every uploader, resets count/cover and closes open upload sessions.
 * Call it FIRST in the transaction (lock order: users → memory → photos → sessions).
 * Storage files are NOT touched here – call deleteMemoryStorageFolder() after the commit.
 */
const purgeMemoryPhotosTx = async (conn, memoryId, userId) => {
  const affected = await dl.listMemoryAffectedUsersDb(conn, memoryId);
  const lockIds = [...new Set([...affected, userId])].sort();
  const users = new Map();
  for (const id of lockIds) users.set(id, await dl.lockUserStorageDb(conn, id));

  const memory = await dl.lockMemoryDb(conn, memoryId);
  if (!memory) throw new NotFoundError('Memory not found', { code: 'MEMORY_NOT_FOUND' });
  if (String(memory.userId) !== userId) {
    throw new ForbiddenError('Only the creator can delete this memory', { code: 'NOT_MEMORY_CREATOR' });
  }

  const photos = await dl.selectAllPhotosForUpdateDb(conn, memoryId);

  const freedByUser = new Map();
  for (const photo of photos) {
    freedByUser.set(photo.uploadedBy, (freedByUser.get(photo.uploadedBy) ?? 0) + photo.bytes);
  }
  for (const [ownerId, bytes] of freedByUser) {
    if (users.get(ownerId)) await dl.addUserStorageDb(conn, ownerId, -bytes); // owner may be deleted
  }

  if (photos.length > 0) await dl.deleteAllPhotosDb(conn, memoryId);
  await dl.resetPictureCountDb(conn, memoryId);
  await dl.setTitlePicDb(conn, memoryId, '', null);
  await dl.closeMemoryUploadSessionsDb(conn, memoryId);

  const me = users.get(userId);
  const reserved = Number(await dl.sumActiveReservationsDb(conn, userId));
  return {
    deletedPhotoCount: photos.length,
    storageUsedBytes: me ? Math.max(0, Number(me.usedBytes) - (freedByUser.get(userId) ?? 0)) + reserved : null,
  };
};

/** Best effort after commit. Trailing slash: "memories/1/" must not match "memories/12/". */
const deleteMemoryStorageFolder = (memoryId) =>
  storage.deleteByPrefixes([`memories/${memoryId}/`]).catch(() => { /* logged in storage module */ });

/** For a scheduler later (Cloud Scheduler / cron). */
const expireStaleUploadSessions = () => dl.expireStaleUploadSessionsDb();

// ── Orphan cleanup (Cloud Scheduler) ─────────────────────────────────────────

/** Sessions live 24h → anything older than 48h can never be registered anymore. */
const DEFAULT_ORPHAN_MIN_AGE_HOURS = 48;
const MAX_DELETES_PER_RUN = 500;
/** memories/{id}/{clientId}.{ext} or memories/{id}/thumbs/{clientId}.jpg */
const MEMORY_OBJECT_PATTERN = /^memories\/(\d+)\/(?:thumbs\/)?[A-Za-z0-9_-]+\.[a-z0-9]{2,5}$/;

const orphanMinAgeHours = () => {
  const value = Number(process.env.STORAGE_CLEANUP_MIN_AGE_HOURS);
  return Number.isFinite(value) && value >= 1 ? value : DEFAULT_ORPHAN_MIN_AGE_HOURS;
};

/**
 * Nightly job: expires stale upload sessions and deletes objects under memories/
 * that have no row in memory_photos (canceled uploads, failed registrations,
 * leftovers of deleted memories). Unknown paths are logged, never deleted.
 */
const cleanupOrphanedStorage = async ({ dryRun }) => {
  const startedAt = Date.now();
  const minAgeHours = orphanMinAgeHours();
  const cutoff = startedAt - minAgeHours * 60 * 60 * 1000;

  const expiredSessions = await dl.expireStaleUploadSessionsDb();

  const stats = { scanned: 0, tooYoung: 0, unknown: 0, registered: 0, orphaned: 0, orphanedBytes: 0 };
  const orphans = [];
  let pageToken = null;

  do {
    const page = await storage.listObjectsPage('memories/', pageToken);
    pageToken = page.nextPageToken;
    stats.scanned += page.objects.length;

    const candidates = [];
    for (const obj of page.objects) {
      const match = MEMORY_OBJECT_PATTERN.exec(obj.path);
      if (!match) {
        stats.unknown++;
        logger.warn({ event: 'STORAGE_CLEANUP_UNKNOWN_OBJECT', path: obj.path }, 'Unknown object under memories/ – skipped');
        continue;
      }
      const created = obj.createdAt.getTime();
      if (!Number.isFinite(created) || created > cutoff) {
        stats.tooYoung++;
        continue;
      }
      candidates.push({ ...obj, memoryId: match[1] });
    }
    if (candidates.length === 0) continue;

    // Memories that no longer exist have no rows → all their objects count as orphans.
    const registered = await dl.listRegisteredPathsDb([...new Set(candidates.map(c => c.memoryId))]);
    for (const candidate of candidates) {
      if (registered.has(candidate.path)) {
        stats.registered++;
      } else {
        stats.orphaned++;
        stats.orphanedBytes += candidate.size;
        orphans.push(candidate);
      }
    }
  } while (pageToken && orphans.length < MAX_DELETES_PER_RUN);

  const toDelete = orphans.slice(0, MAX_DELETES_PER_RUN).map(o => o.path);
  const deleted = !dryRun && toDelete.length > 0 ? await storage.deleteObjects(toDelete) : 0;

  const result = {
    dryRun,
    minAgeHours,
    expiredSessions,
    ...stats,
    deleted,
    limitReached: orphans.length >= MAX_DELETES_PER_RUN,
    durationMs: Date.now() - startedAt,
  };
  logger.info(
    { event: 'STORAGE_CLEANUP_FINISHED', ...result, samplePaths: toDelete.slice(0, 50) },
    dryRun ? 'Storage cleanup finished (dry run)' : 'Storage cleanup finished'
  );
  return result;
};

module.exports = {
  reserveQuota,
  openUploadSession,
  createUploadSession,
  registerPhoto,
  completeUploadSession,
  expireStaleUploadSessions,
  listMemoryPhotos,
  deleteMemoryPhotos,
  setCoverPhoto,
  purgeMemoryPhotosTx,
  deleteMemoryStorageFolder,
  cleanupOrphanedStorage,
};