const express = require('express');
const router = express.Router();
const { param } = require('express-validator');

const authenticateFirebaseToken = require('../../middleware/authMiddleware');
const { validateMemoryId, validateAddFriendsToMemory, validateUpdatePictureCount, validateUpdateTitle } = require('../../middleware/validation/validateMemory');
const { validateFirebaseUID } = require('../../middleware/validation/validateUsers');
const handleValidationErrors = require('../../middleware/validationMiddleware');
const { ValidationError, NotFoundError } = require('../../middleware/errorHandling/customErrors');

const {
  getAddedMemories,
  getUserAllMemories,
  getSinglePlannedMemory,
  getMemoryById,
  getMemoryFriends,
  getFriendsWithSharedCount,
  addFriendsToMemory,
  updateMemoryPictureCount,
  updateMemoryTitle,
  deleteMemoryAndFriends,
  removeFriendFromMemory,
  generateShareLink,
  validateShareToken,
  joinMemoryViaToken,
  checkMembership,
  getMemoriesSearchData,
  addPlaceholdersToMemory,
  removePlaceholderFromMemory,
} = require('./memoriesService');

const MAX_PAGE_SIZE = 50;
const MAX_SEARCH_LENGTH = 100;
const DEFAULT_PAGE_SIZE = 9;
const VALID_FILTERS = ['past', 'active', 'future'];

const parsePagination = (query) => ({
  page: Math.max(parseInt(query.page, 10) || 0, 0),
  pageSize: Math.min(Math.max(parseInt(query.pageSize, 10) || DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE),
});

const parseFilter = (filter) => {
  if (filter === undefined || filter === '') return undefined;
  if (!VALID_FILTERS.includes(filter)) {
    throw new ValidationError(`filter must be one of: ${VALID_FILTERS.join(', ')}`, { code: 'INVALID_FILTER' });
  }
  return filter;
};

/**
 * GET added memories for a user with pagination and filter (active/past/future)
 * @route GET /addedMemories/:userId
 * @query page - page number (0-indexed)
 * @query pageSize - number of items per page
 * @query ascending - sort order
 * @query filter - 'past' | 'active' | 'future'
 */
router.get('/addedMemories/:userId', authenticateFirebaseToken, validateFirebaseUID, handleValidationErrors, async (req, res, next) => {
  try {
    const { userId } = req.params;
    const ascending = req.query.ascending === 'true';
    const { page, pageSize } = parsePagination(req.query);
    const filter = parseFilter(req.query.filter);

    const result = await getAddedMemories(userId, ascending, page, pageSize, filter);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

/**
 * GET all ARCHIVED memories a user has with pagination
 * @route GET /all/:userId
 * @query page - page number (0-indexed)
 * @query pageSize - number of items per page
 * @query ascending - sort order
 */
router.get('/all/:userId', authenticateFirebaseToken, validateFirebaseUID, handleValidationErrors, async (req, res, next) => {
  try {
    const { userId } = req.params;
    const ascending = req.query.ascending === 'true';
    const { page, pageSize } = parsePagination(req.query);
    const filter = parseFilter(req.query.filter);
    const search = typeof req.query.search === 'string'
      ? req.query.search.trim().slice(0, MAX_SEARCH_LENGTH)
      : '';
    const pinnedOnly = req.query.pinnedOnly === 'true';

    const result = await getUserAllMemories(userId, { ascending, page, pageSize, filter, search, pinnedOnly });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

/**
 * GET details of a specific PLANNED memory
 * @route GET /planning/:memoryId
 */
router.get('/planning/:memoryId', authenticateFirebaseToken, param('memoryId').isInt({ min: 1 }).toInt(), handleValidationErrors,
  async (req, res, next) => {
    try {
      const result = await getSinglePlannedMemory(req.params.memoryId, req.user.uid);
      if (!result) throw new NotFoundError('Planned memory not found');
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

/**
 * GET minimal memory data for search/filtering
 * @route GET /searchData/:userId
 * @query includeShared - if 'true', includes friends' memories
 */
router.get('/searchData/:userId', authenticateFirebaseToken, validateFirebaseUID, handleValidationErrors, async (req, res, next) => {
  try {
    const includeShared = req.query.includeShared === 'true';
    const memories = await getMemoriesSearchData(req.params.userId, includeShared);
    res.json(memories);
  } catch (error) {
    next(error);
  }
});

/**
 * GET Check if user is a member of a memory
 * @route GET /:memoryId/member/:userId
 */
router.get('/:memoryId/member/:userId',
  authenticateFirebaseToken,
  validateMemoryId,
  validateFirebaseUID,
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { memoryId, userId } = req.params;
      const result = await checkMembership(memoryId, userId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET details of a specific memory by memoryId
 * @route GET /:memoryId
 */
router.get('/:memoryId', authenticateFirebaseToken, validateMemoryId, handleValidationErrors, async (req, res, next) => {
  try {
    const memory = await getMemoryById(req.params.memoryId);
    if (!memory) throw new NotFoundError('Memory not found');
    res.json(memory);
  } catch (error) {
    next(error);
  }
});

/**
 * GET friends who are part of a memory
 * @route GET /:memoryId/:userId/friends
 */
router.get('/:memoryId/:userId/friends', authenticateFirebaseToken, validateMemoryId, validateFirebaseUID, handleValidationErrors, async (req, res, next) => {
  try {
    const { memoryId, userId } = req.params;
    const friends = await getMemoryFriends(memoryId, userId);

    if (friends.length > 0) {
      res.json(friends);
    } else {
      res.json({ message: 'No friends added to the Memory' });
    }
  } catch (error) {
    next(error);
  }
});

/**
 * GET friends with shared memory count for a specific memory
 * @route GET /:memoryId/:userId/friends-with-shared-count
 */
router.get('/:memoryId/:userId/friends-with-shared-count', authenticateFirebaseToken, validateMemoryId, validateFirebaseUID, handleValidationErrors, async (req, res, next) => {
  try {
    const { memoryId, userId } = req.params;
    const friendsWithSharedCount = await getFriendsWithSharedCount(memoryId, userId);
    res.json(friendsWithSharedCount);
  } catch (error) {
    next(error);
  }
});

/**
 * POST Add friends to a memory
 * @route POST /addFriendsToMemory
 */
router.post('/addFriendsToMemory', authenticateFirebaseToken, validateAddFriendsToMemory, handleValidationErrors, async (req, res, next) => {
  try {
    const { friendIds, memoryId } = req.body;
    await addFriendsToMemory(friendIds, memoryId);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

/**
 * POST Add placeholders to a memory
 * @route POST /addPlaceholdersToMemory
 */
router.post('/addPlaceholdersToMemory', authenticateFirebaseToken, handleValidationErrors, async (req, res, next) => {
  try {
    const { placeholders, memoryId } = req.body;
    const results = await addPlaceholdersToMemory(placeholders, memoryId, req.user.uid);
    res.json({ success: true, placeholders: results });
  } catch (error) {
    next(error);
  }
});

/**
 * POST Generate or get share link for a memory
 * @route POST /:memoryId/share
 *
 * generateShareLink must throw NotFoundError('Memory not found') and
 * ForbiddenError('User does not have permission to share this memory').
 */
router.post('/:memoryId/share', authenticateFirebaseToken, validateMemoryId, handleValidationErrors, async (req, res, next) => {
  try {
    const result = await generateShareLink(req.params.memoryId, req.user.uid);
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:4200';

    // Return both direct link and OG preview link
    res.json({
      shareLink: `${frontendUrl}/og/memory/${result.shareToken}`,
      directLink: `${frontendUrl}/memory/join/${result.shareToken}`,
      shareToken: result.shareToken,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET Validate share token and fetch memory + placeholders
 * @route GET /share/validate/:token
 */
router.get('/share/validate/:token', authenticateFirebaseToken, async (req, res, next) => {
  try {
    // Always trust the Firebase token over req.body
    const result = await validateShareToken(req.params.token, req.user.uid);
    if (!result.valid) throw new NotFoundError('Invalid or expired share link', { code: 'SHARE_LINK_INVALID' });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

/**
 * POST Join a memory via share token (supports optional placeholder claim)
 * @route POST /share/join
 *
 * joinMemoryViaToken must throw NotFoundError('Invalid or expired share link', { code: 'SHARE_LINK_INVALID' }).
 */
router.post('/share/join', authenticateFirebaseToken, async (req, res, next) => {
  try {
    const { token, placeholderId } = req.body;
    if (!token) throw new ValidationError('Share token is required');

    const result = await joinMemoryViaToken(token, req.user.uid, placeholderId);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

/**
 * PUT Update the picture count for a memory
 * @route PUT /picturecount/:memoryId
 */
router.put('/picturecount/:memoryId', authenticateFirebaseToken, validateUpdatePictureCount, handleValidationErrors, async (req, res, next) => {
  try {
    const updateResult = await updateMemoryPictureCount(req.params.memoryId, req.body.picture_count);
    if (!updateResult) throw new NotFoundError('Memory not found');
    res.json({ message: 'Memory updated successfully' });
  } catch (error) {
    next(error);
  }
});

/**
 * PUT Update the title of a memory
 * @route PUT /updateMemoryTitle/:memoryId
 */
router.put('/updateMemoryTitle/:memoryId', authenticateFirebaseToken, validateUpdateTitle, handleValidationErrors, async (req, res, next) => {
  try {
    const updateResult = await updateMemoryTitle(req.params.memoryId, req.body.newTitle);
    if (!updateResult) throw new NotFoundError('Memory not found');
    res.json({ message: 'Memory updated successfully' });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE Remove a placeholder from a memory
 * @route DELETE /deletePlaceholderFromMemory
 *
 * Must be registered BEFORE DELETE /:memoryId, otherwise that route matches first.
 */
router.delete('/deletePlaceholderFromMemory', authenticateFirebaseToken, handleValidationErrors, async (req, res, next) => {
  try {
    const { placeholderId, memoryId } = req.body;
    await removePlaceholderFromMemory(placeholderId, memoryId);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE a memory incl. photos, members and files
 * @route DELETE /:memoryId
 * @returns 200 { message, storageUsedBytes } | 403 NOT_MEMORY_CREATOR | 404 MEMORY_NOT_FOUND
 */
router.delete('/:memoryId', authenticateFirebaseToken, validateMemoryId, handleValidationErrors, async (req, res, next) => {
  try {
    const result = await deleteMemoryAndFriends(req.params.memoryId, req.user.uid);
    if (!result.deleted) throw new NotFoundError('Memory not found'); // fallback if deleted concurrently
    res.json({
      message: 'Memory and associated friends deleted successfully',
      storageUsedBytes: result.storageUsedBytes,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE Remove a friend from a memory
 * @route DELETE /:memoryId/:userId
 */
router.delete('/:memoryId/:userId', authenticateFirebaseToken, validateMemoryId, validateFirebaseUID, handleValidationErrors, async (req, res, next) => {
  try {
    const { memoryId, userId } = req.params;
    await removeFriendFromMemory(req.user.uid, userId, memoryId);
    res.json({ message: 'Friend removed successfully from Memory' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;