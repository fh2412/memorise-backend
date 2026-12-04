const { withTransaction } = require('../memory-uploads/memoryUploadsDatalink');
const { requireMembership, parseJson, loadItem, pick, assertLinkHasUrl, requireItem, normalizeAssignees, eventFor } = require('../plan-items/planItemsService');
const { ValidationError, NotFoundError, ForbiddenError } = require('../../domain/errors/customErrors'); // adjust path
const dl = require('./planCommentsDatalink');
const { summarizeReactions } = require('./planSocialReader');

const CREATABLE_TYPES = new Set(['note', 'idea', 'todo', 'link']);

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
    if (fields.type && fields.type !== current.type && !CREATABLE_TYPES.has(current.type)) {
      throw new ValidationError(`A ${current.type} cannot change its type`, { code: 'ITEM_TYPE_LOCKED' });
    }
    assertLinkHasUrl(
      fields.type ?? current.type,
      'payload' in fields ? fields.payload : parseJson(current.payload),
    );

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
    for (const event of eventFor(current, fields, added, removed)) {
      await dl.insertEventDb(conn, { memoryId, userId, itemId, itemTitle, ...event });
    }

    return loadItem(conn, memoryId, itemId, userId);
  });

const isAuthor = (comment, userId) => String(comment.user_id) === String(userId);

/** Loads a comment of this item or throws 404. */
const requireComment = async (conn, itemId, commentId, opts) => {
  const comment = await dl.findCommentDb(conn, itemId, commentId, opts);
  if (!comment) throw new NotFoundError('Comment not found', { code: 'COMMENT_NOT_FOUND' });
  return comment;
};

const listComments = (userId, memoryId, itemId, { limit = 50, before = null } = {}) =>
  withTransaction(async (conn) => {
    await requireMembership(conn, memoryId, userId);
    await requireItem(conn, memoryId, itemId);

    // Fetch one extra row to know whether another page exists without a COUNT query.
    const rows = await dl.findCommentsDb(conn, itemId, { limit: limit + 1, before });
    const hasMore = rows.length > limit;
    return { comments: hasMore ? rows.slice(0, limit) : rows, hasMore };
  });

const addComment = (userId, memoryId, itemId, body) =>
  withTransaction(async (conn) => {
    await requireMembership(conn, memoryId, userId);
    await requireItem(conn, memoryId, itemId);

    const commentId = await dl.insertCommentDb(conn, itemId, userId, body);
    return requireComment(conn, itemId, commentId); // re-read so created_at etc. come from the DB
  });

const editComment = (userId, memoryId, itemId, commentId, body) =>
  withTransaction(async (conn) => {
    await requireMembership(conn, memoryId, userId);
    await requireItem(conn, memoryId, itemId);

    const comment = await requireComment(conn, itemId, commentId, { forUpdate: true });
    if (!isAuthor(comment, userId)) {
      throw new ForbiddenError('You can only edit your own comments', { code: 'COMMENT_EDIT_FORBIDDEN' });
    }
    if (comment.body === body) return comment; // no change, so no "edited" marker

    await dl.updateCommentDb(conn, itemId, commentId, body);
    return requireComment(conn, itemId, commentId);
  });

const deleteComment = (userId, memoryId, itemId, commentId) =>
  withTransaction(async (conn) => {
    await requireMembership(conn, memoryId, userId);
    await requireItem(conn, memoryId, itemId);

    const comment = await requireComment(conn, itemId, commentId, { forUpdate: true });
    if (!isAuthor(comment, userId)) {
      throw new ForbiddenError('You can only delete your own comments', { code: 'COMMENT_DELETE_FORBIDDEN' });
    }
    await dl.deleteCommentDb(conn, itemId, commentId);
  });

/**
 * Idempotently adds (on = true) or removes (on = false) the caller's reaction on an item.
 * Returns the item's up-to-date reaction summary.
 */
const setReaction = (userId, memoryId, itemId, reaction, on) =>
  withTransaction(async (conn) => {
    await requireMembership(conn, memoryId, userId);
    await requireItem(conn, memoryId, itemId);

    if (on) await dl.insertReactionDb(conn, itemId, userId, reaction);
    else await dl.deleteReactionDb(conn, itemId, userId, reaction);

    const rows = await dl.findReactionsDb(conn, [itemId]);
    return summarizeReactions(rows, userId);
  });

module.exports = { updateItem, setReaction, listComments, addComment, editComment, deleteComment };