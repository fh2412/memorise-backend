const { ValidationError, NotFoundError, ForbiddenError } = require('../../middleware/errorHandling/customErrors');// Pfad anpassen
const { withTransaction } = require('../memory-uploads/memoryUploadsDatalink');
const { attachPollData } = require('../plan-polls/planPollsReader');
const dl = require('./planItemsDatalink');
const { attachSocialData } = require('../plan-comments/planSocialReader');
const { findMilestoneStatesDb } = require('../plan-progress/planProgressDatalink');
const { attachBookingData } = require('../plan-bookings/planBookingsReader');
const { linkPayloadFromCache } = require('../link-preview/linkPreviewCache');
const { clearIfFromPoll } = require('../plan-destination/planDestinationWriter');

const CREATABLE_TYPES = new Set(['note', 'idea', 'todo', 'link']);
const LAYOUT_ONLY = new Set(['board_x', 'board_y', 'color']);

// ---------- public ----------

const listItems = (userId, memoryId) =>
  withTransaction(async (conn) => {
    const membership = await requireMembership(conn, memoryId, userId);
    const rows = await dl.findItemsDb(conn, memoryId);
    const assignees = groupAssignees(await dl.findAssigneesDb(conn, rows.map((r) => r.item_id)));
    let items = rows.map((r) => toApiItem(r, assignees.get(r.item_id)));
    items = await attachPollData(conn, items, userId);
    items = await attachSocialData(conn, items, userId);
    items = await attachBookingData(conn, items);
    const milestones = (await findMilestoneStatesDb(conn, [memoryId])).map((m) => ({ milestone: m.milestone, state: m.state }));
    return { items, viewer: { userId, isOwner: membership.isCreator }, milestones };
  });

const listEvents = (userId, memoryId, { limit = 30, before = null, after = null } = {}) =>
  withTransaction(async (conn) => {
    await requireMembership(conn, memoryId, userId);
    return dl.findEventsDb(conn, memoryId, { limit, before, after });
  });

const createItem = (userId, memoryId, input) =>
  withTransaction(async (conn) => {
    await requireMembership(conn, memoryId, userId);
    assertLinkHasUrl(input.type, input.payload);
    if (input.type === 'link') {
      input = { ...input, payload: await linkPayloadFromCache(conn, input.payload.url) };
    }
    const assignees = await normalizeAssignees(conn, memoryId, input.assignees);

    const itemId = await dl.insertItemDb(conn, memoryId, userId, input);
    if (assignees.length) await dl.replaceAssigneesDb(conn, itemId, assignees);

    await dl.insertEventDb(conn, {
      memoryId, userId, action: 'item_created', itemId, itemTitle: input.title,
    });
    for (const targetUserId of assignees) {
      await dl.insertEventDb(conn, {
        memoryId, userId, action: 'item_assigned', itemId, itemTitle: input.title, targetUserId,
      });
    }

    return loadItem(conn, memoryId, itemId, userId);
  });

const updateItem = (userId, memoryId, itemId, patch) =>
  withTransaction(async (conn) => {
    await requireMembership(conn, memoryId, userId);
    const current = await requireItem(conn, memoryId, itemId, { forUpdate: true });
    const fields = pick(patch, dl.UPDATABLE_COLUMNS);

    if (current.type === 'poll') {
      if ('status' in fields && fields.status !== current.status) {
        throw new ValidationError('Use the poll endpoints to decide or reopen a poll', { code: 'POLL_STATUS_LOCKED' });
      }
      if (fields.category === 'dates') {
        throw new ValidationError('Polls cannot be in the dates category', { code: 'POLL_CATEGORY_DATES' });
      }
    }
    if (current.type === 'booking') {
      const locked = ['status', 'category', 'type', 'payload'].filter((k) => k in fields);
      if (locked.length) {
        throw new ValidationError('Use the booking endpoint to change booking details', { code: 'BOOKING_FIELDS_LOCKED' });
      }
    }
    if (fields.type && fields.type !== current.type && !CREATABLE_TYPES.has(current.type)) {
      throw new ValidationError(`A ${current.type} cannot change its type`, { code: 'ITEM_TYPE_LOCKED' });
    }
    assertLinkHasUrl(
      fields.type ?? current.type,
      'payload' in fields ? fields.payload : parseJson(current.payload),
    );
    if ((fields.type ?? current.type) === 'link' && 'payload' in fields) {
      fields.payload = await linkPayloadFromCache(conn, fields.payload.url);
    }

    await dl.updateItemDb(conn, memoryId, itemId, fields);

    let added = [];
    let removed = [];
    if (patch.assignees !== undefined) {
      const before = (await dl.findAssigneesDb(conn, [itemId])).map((a) => a.user_id);
      const after = await normalizeAssignees(conn, memoryId, patch.assignees);
      added = after.filter((id) => !before.includes(id));
      removed = before.filter((id) => !after.includes(id));
      if (added.length || removed.length) await dl.replaceAssigneesDb(conn, itemId, after);
    }

    const itemTitle = fields.title ?? current.title;
    const action = eventFor(current, fields, added.length > 0 || removed.length > 0);
    if (action) {
      await dl.insertEventDb(conn, { memoryId, userId, itemId, itemTitle, action });
    }

    return loadItem(conn, memoryId, itemId, userId);
  });

/** @throws {ForbiddenError} weder Item-Creator noch Plan-Owner */
const deleteItem = (userId, memoryId, itemId) =>
  withTransaction(async (conn) => {
    const membership = await requireMembership(conn, memoryId, userId);
    const current = await requireItem(conn, memoryId, itemId, { forUpdate: true });

    if (!membership.isCreator && current.created_by !== userId) {
      throw new ForbiddenError('Only the item creator or the plan owner can delete this item', {
        code: 'ITEM_DELETE_FORBIDDEN',
      });
    }

    if (current.type === 'poll') {
      await clearIfFromPoll(conn, { memoryId, userId, pollItemId: itemId });
    }
    await dl.deleteItemDb(conn, memoryId, itemId);
    await dl.insertEventDb(conn, { memoryId, userId, action: 'item_deleted', itemId, itemTitle: current.title });
  });

// ---------- helpers ----------

/** 404 instead of 403: don't reveal that a memory exists to non-members. */
const requireMembership = async (conn, memoryId, userId) => {
  const membership = await dl.findMembershipDb(conn, memoryId, userId);
  if (!membership) throw new NotFoundError('Memory not found', { code: 'MEMORY_NOT_FOUND' });
  return membership;
};

const requireItem = async (conn, memoryId, itemId, opts) => {
  const item = await dl.findItemDb(conn, memoryId, itemId, opts);
  if (!item) throw new NotFoundError('Plan item not found', { code: 'ITEM_NOT_FOUND' });
  return item;
};

const loadItem = async (conn, memoryId, itemId, viewerId) => {
  const row = await requireItem(conn, memoryId, itemId);
  const assignees = await dl.findAssigneesDb(conn, [itemId]);
  let [item] = await attachPollData(conn, [toApiItem(row, assignees.map((a) => a.user_id))], viewerId);
  [item] = await attachBookingData(conn, [item]);
  [item] = await attachSocialData(conn, [item], viewerId);
  return item;
};

/** Dedupes and ensures every assignee is crew. Placeholders can't be assigned (no user_id). */
const normalizeAssignees = async (conn, memoryId, assignees) => {
  if (!assignees?.length) return [];
  const unique = [...new Set(assignees)];
  const crew = new Set(await dl.findCrewUserIdsDb(conn, memoryId));
  if (unique.some((id) => !crew.has(id))) {
    throw new ValidationError('Assignee is not part of the crew', { code: 'ASSIGNEE_NOT_IN_CREW' });
  }
  return unique;
};

const assertLinkHasUrl = (type, payload) => {
  if (type === 'link' && typeof payload?.url !== 'string') {
    throw new ValidationError('A link item needs payload.url', { code: 'LINK_URL_REQUIRED' });
  }
};

/** Returns the feed action for a patch, or null for layout-only / no-op changes. */
const eventFor = (current, fields, assigneesChanged) => {
  if (fields.status && fields.status !== current.status) {
    if (fields.status === 'done') return 'item_completed';
    if (fields.status === 'dismissed') return 'item_dismissed';
    if (current.status === 'done') return 'item_reopened';
  }
  const changed = Object.keys(fields).some((k) => {
    if (LAYOUT_ONLY.has(k) || k === 'status') return false;
    if (k === 'payload') return JSON.stringify(fields.payload ?? null) !== JSON.stringify(parseJson(current.payload));
    return (fields[k] ?? null) !== (current[k] ?? null);
  });
  return changed || assigneesChanged ? 'item_updated' : null;
};

const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => k in obj).map((k) => [k, obj[k]]));

/** mysql2 parses JSON columns already; the string branch covers MariaDB (JSON = LONGTEXT). */
const parseJson = (value) => {
  if (typeof value !== 'string') return value ?? null;
  try { return JSON.parse(value); } catch { return null; }
};

const groupAssignees = (rows) => {
  const map = new Map();
  for (const { item_id, user_id } of rows) {
    if (!map.has(item_id)) map.set(item_id, []);
    map.get(item_id).push(user_id);
  }
  return map;
};

const toApiItem = (row, assignees = []) => ({ ...row, payload: parseJson(row.payload), assignees });

module.exports = {
  listItems, createItem, updateItem, deleteItem, listEvents,
  requireMembership, loadItem, parseJson, assertLinkHasUrl, pick, requireItem, normalizeAssignees, eventFor,
};