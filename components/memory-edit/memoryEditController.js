const express = require('express');
const router = express.Router();
const authenticateFirebaseToken = require('../../middleware/authMiddleware');
const handleValidationErrors = require('../../middleware/validationMiddleware');
const { validateUpdateMemoryDetails, validateListPlaceholders, validateUpdateMemoryDates } = require('./memoryEditValidators');
const { updateMemoryDetails, listPlaceholders, updateMemoryDates  } = require('./memoryEditService');

/**
 * PUT Update a memory (details, location, crew) in one transaction
 * @route PUT /:memoryId
 * @returns 200 { memoryId, locationId, placeholders } | 400 | 403 | 404
 */
router.put('/:memoryId(\\d+)',
  authenticateFirebaseToken,
  validateUpdateMemoryDetails,
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const result = await updateMemoryDetails(req.params.memoryId, req.user.uid, req.body);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET Placeholders of a memory
 * @route GET /:memoryId/placeholders
 * @returns 200 { placeholders: { id, name }[] } | 403 | 404
 */
router.get('/:memoryId(\\d+)/placeholders',
  authenticateFirebaseToken,
  validateListPlaceholders,
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const placeholders = await listPlaceholders(req.params.memoryId, req.user.uid);
      res.json({ placeholders });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PATCH Set or clear only the dates of a memory (owner only)
 * @route PATCH /:memoryId/dates
 * @body { startDate: 'YYYY-MM-DD' | null, endDate?: 'YYYY-MM-DD' | null }
 * @returns 200 { memoryId, startDate, endDate, changed } | 400 | 403 DATES_OWNER_ONLY | 404
 */
router.patch('/:memoryId(\\d+)/dates',
  authenticateFirebaseToken,
  validateUpdateMemoryDates,
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const result = await updateMemoryDates(req.user.uid, Number(req.params.memoryId), req.body);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
