const { ZipArchive } = require('archiver');
const db = require('../../config/db');
const logger = require('../../middleware/logger');
const { NotFoundError, ForbiddenError, AuthenticationError } = require('../../domain/errors/customErrors'); // adjust path
const { canUserAccessMemoryDb, memoryExistsDb } = require('../memory-uploads/memoryUploadsDatalink');
const { getMemoryTitleDb, listPhotosForDownloadDb } = require('./memoryDownloadDatalink');
const { createTicket, verifyTicket, TICKET_TTL_SECONDS } = require('./memoryDownloadTicket');
const { buildEntryNames, zipFileName, contentDisposition } = require('./memoryDownloadNames');
const { getStorage } = require('firebase-admin/storage');
const { initializeApp, getApps, getApp } = require('firebase-admin/app');

const getBucket = () => {
  const name = process.env.FIREBASE_STORAGE_BUCKET;
  const app = getApps().length ? getApp() : initializeApp();
  const storage = getStorage(app);
  return name ? storage.bucket(name) : storage.bucket();
};

/**
 * Creator + members only (same rule as viewing photos).
 * @throws {NotFoundError} memory doesn't exist / has no photos
 * @throws {ForbiddenError} user is not a member
 */
const loadDownload = async (memoryId, userId, photoIds) => {
  if (!(await canUserAccessMemoryDb(db, memoryId, userId))) {
    if (!(await memoryExistsDb(db, memoryId))) {
      throw new NotFoundError('Memory not found', { code: 'MEMORY_NOT_FOUND' });
    }
    throw new ForbiddenError('No permission for this memory'); // code: FORBIDDEN
  }

  const [title, photos] = await Promise.all([
    getMemoryTitleDb(db, memoryId),
    listPhotosForDownloadDb(db, memoryId, photoIds?.length ? photoIds : null),
  ]);
  if (photos.length === 0) throw new NotFoundError('No photos to download', { code: 'NO_PHOTOS' });
  return { title, photos };
};

/** Step 1 (app, with Bearer token): validates everything, returns a 2-minute ticket. */
const createDownloadTicket = async (memoryId, userId, photoIds) => {
  const { photos } = await loadDownload(memoryId, userId, photoIds);
  return {
    ticket: createTicket(memoryId, userId),
    fileCount: photos.length,
    totalBytes: photos.reduce((sum, p) => sum + Number(p.sizeBytes), 0),
    expiresInSeconds: TICKET_TTL_SECONDS,
  };
};

/**
 * Step 2 (browser, with ticket): streams the ZIP.
 * - No compression (store): JPEG/HEIC don't get smaller, level 9 only burned CPU.
 * - One file at a time straight from Storage → constant memory, any memory size.
 * - Errors/aborts end the response instead of crashing the process.
 *
 * Errors thrown BEFORE the first byte go to the central errorHandler (JSON).
 * Once streaming has started, the headers are out and the response can only be
 * cut off, so those failures are logged here (this is the only place they are logged).
 *
 * @throws {AuthenticationError} ticket invalid or expired
 */
const streamDownload = async ({ memoryId, ticket, photoIds, res }) => {
  const verified = verifyTicket(ticket, memoryId);
  if (!verified) {
    throw new AuthenticationError('Download link expired. Please try again.', { code: 'TICKET_INVALID' });
  }

  const { title, photos } = await loadDownload(memoryId, verified.userId, photoIds);
  const names = buildEntryNames(photos);

  // The response is a file download in a hidden iframe of the app → drop helmet's frame/CORP headers.
  res.removeHeader('X-Frame-Options');
  res.removeHeader('Content-Security-Policy');
  res.removeHeader('Cross-Origin-Resource-Policy');
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', contentDisposition(zipFileName(title)));
  res.setHeader('Cache-Control', 'no-store');

  const archive = new ZipArchive({ store: true });
  let stopped = false;
  let currentSource = null;
  let resolveStopped;
  const stoppedPromise = new Promise((resolve) => { resolveStopped = resolve; });

  // 'warn' = expected (client left), 'error' = our side failed (Storage/archive)
  const stop = (reason, level = 'warn') => {
    if (stopped) return;
    stopped = true;
    logger[level]({ memoryId, reason }, 'Memory download stopped');
    currentSource?.destroy();
    archive.abort();
    res.destroy();
    resolveStopped();
  };

  archive.on('warning', (err) => logger.warn({ memoryId, reason: err.message }, 'ZIP warning'));
  archive.on('error', (err) => stop(`archive error: ${err.message}`, 'error'));
  res.on('close', () => { if (!res.writableFinished) stop('client disconnected'); });
  archive.pipe(res);

  const bucket = getBucket();
  for (let i = 0; i < photos.length && !stopped; i++) {
    const photo = photos[i];
    const entryDone = new Promise((resolve) => archive.once('entry', resolve));

    const source = bucket.file(photo.storagePath).createReadStream();
    currentSource = source;
    source.on('error', (err) => stop(`reading ${photo.storagePath}: ${err.message}`, 'error'));
    archive.append(source, { name: names[i], date: photo.createdAt });

    await Promise.race([entryDone, stoppedPromise]);
  }

  if (!stopped) await archive.finalize();
};

module.exports = { createDownloadTicket, streamDownload };