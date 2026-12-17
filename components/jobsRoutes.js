const express = require('express');
const router = express.Router();
const authenticateSchedulerJob = require('../../middleware/jobAuthMiddleware');
const { cleanupOrphanedStorage } = require('../memory-uploads/memoryUploadsService'); // adjust path

/**
 * POST Nightly storage cleanup (Cloud Scheduler only)
 * @route POST /jobs/storage-cleanup
 * @returns 200 { dryRun, scanned, orphaned, deleted, ... }
 */
router.post('/storage-cleanup', authenticateSchedulerJob, async (req, res, next) => {
  try {
    const dryRun = process.env.STORAGE_CLEANUP_DRY_RUN !== 'false'; // default: dry run
    res.json(await cleanupOrphanedStorage({ dryRun }));
  } catch (error) {
    next(error);
  }
});

module.exports = router;