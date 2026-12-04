const express = require('express');
const router = express.Router();
const authenticateFirebaseToken = require('../../middleware/authMiddleware');
const handleValidationErrors = require('../../middleware/validationMiddleware');
const { createActivity, getActivityDetails, getAllActivities, createUserActivity, updateActivityWithFiles, finalizeActivity, getAllUserActivities, getSuggestedActivity, getFilteredActivities, getActivityCreatorDetails, getUserActivityStats, archiveActivity, updateUserActivity, updateThumbmail, getBookmarkedActivities, updateMemoryActivity } = require('./activitiesService');
const { validateActivityId, validateCreateActivity, validateUpdateActivity, validateUserCreateActivity } = require('../../middleware/validation/validateActivity');
const { validateFirebaseUID } = require('../../middleware/validation/validateUsers');


/**
 * GET all activities
 * @route GET /
 * @description returns an array of all activities in the memorise database
 */
router.get('/', authenticateFirebaseToken, async (res, next) => {
    try {
        const activities = await getAllActivities();
        res.json(activities);
    } catch (error) {
        next(error);
    }
});

/**
 * GET all activities of an User
 * @route GET /userActivities/:userId
 * @description returns an array of all activities in the memorise database from a user by ID
 */
router.get('/userActivities/:userId', authenticateFirebaseToken, validateFirebaseUID, async (req, res, next) => {
    const userId = req.params.userId;

    try {
        const activities = await getAllUserActivities(userId);
        res.json(activities);
    } catch (error) {
        next(error);
    }
});

/**
 * GET activity by id
 * @route GET /:activityId
 * @description returns a activity by the provided activity id
 */
router.get('/details/:activityId', authenticateFirebaseToken, validateActivityId, handleValidationErrors, async (req, res, next) => {
    const activityId = req.params.activityId;

    try {
        const activity = await getActivityDetails(activityId);
        
        if (!activity) {
            return res.status(404).json({ message: 'Activity not found' });
        }
        
        res.json(activity);
    } catch (error) {
        next(error);
    }
});

/**
 * GET activity creaot by id
 * @route GET /creatorDetails/:activityId/:userId
 * @description returns the creators name and the count of memories this activity has
 */
router.get('/creatorDetails/:activityId/:userId', authenticateFirebaseToken, validateActivityId, handleValidationErrors, async (req, res, next) => {
    const activityId = req.params.activityId;
    const userId = req.params.userId;

    try {
        const response = await getActivityCreatorDetails(activityId, userId);
        
        if (!response) {
            return res.status(404).json({ message: 'Activity not found' });
        }
        
        res.json(response);
    } catch (error) {
       next(error);
    }
});

/**
 * GET get suggested activities
 * @route GET /suggestedActivities/:userId
 * @description returns a list of suggested activities for a user
 */
router.get('/suggestedActivities/:userId', authenticateFirebaseToken, validateFirebaseUID, handleValidationErrors, async (req, res, next) => {
    const userId = req.params.userId;
    try {
        const activity = await getSuggestedActivity(userId);
        if (activity) {
            res.json(activity);
        } else {
            res.status(404).json({ message: 'No suggested Activities found for this User' });
        }
    } catch (error) {
        next(error);
    }
});

/**
 * GET get bookmarked activities
 * @route GET /bookmarkedActivities/:userId
 * @description returns a list of bookmarked activities for a user
 */
router.get('/bookmarkedActivities/:userId', authenticateFirebaseToken, validateFirebaseUID, handleValidationErrors, async (req, res, next) => {
    const userId = req.params.userId;
    try {
        const activity = await getBookmarkedActivities(userId);
        if (activity) {
            res.json(activity);
        } else {
            res.status(404).json({ message: 'No bookmarked Activities found for this User' });
        }
    } catch (error) {
        next(error);
    }
});

/**
 * GET filtered activities
 * @route GET /activities/filtered
 * @description Returns activities filtered by multiple criteria including location, distance, tags, group size, price, season, weather, and name
 */
router.get('/filtered', authenticateFirebaseToken, async (req, res, next) => {
    try {
        // Extract filter parameters from query params
        const filter = {
            lat: req.query.lat || 0,
            lng: req.query.lng || 0,
            distance: parseInt(req.query.distance) || 25,
            groupSize: parseInt(req.query.groupSize) || 0,
            price: parseInt(req.query.price) || 0,
            season: req.query.season || "",
            weather: req.query.weather || "",
            name: req.query.name || "",
            activityType: req.query.activityType || "" // indoor or outdoor
        };

        const userId = req.query.userId;

        const activities = await getFilteredActivities(filter, userId);
        res.json(activities);
    } catch (error) {
        next(error);
    }
});

/**
 * GET users activities stats
 * @route GET /activities/stats
 * @description Returns number of activities created by a user and the total amount of stars received on them
 */
router.get('/stats/:userId', authenticateFirebaseToken, async (req, res, next) => {
    const userId = req.params.userId;
    try {
        const stats = await getUserActivityStats(userId);
        res.json(stats);
    } catch (error) {
        next(error);
    }
});

/**
 * POST new activity
 * @route POST /add-activity
 * @description creates a new activity
 */
router.post('/add-activity', authenticateFirebaseToken, validateCreateActivity, handleValidationErrors, async (req, res, next) => {
    const { title } = req.body;
    try {
        const activityId = await createActivity(title);
        res.json({ message: 'Activity created successfully', activityId: activityId });
    } catch (error) {
        next(error);
    }
});

/**
 * POST new activity
 * @route POST /add-user-ctivity
 * @description Creates a new activity with all details
 */
router.post('/add-user-activity', authenticateFirebaseToken, validateUserCreateActivity, handleValidationErrors, async (req, res, next) => {
    const { title, description, groupSizeMin, groupSizeMax, indoor, costs, location, websiteUrl, seasons, weathers, leadMemoryId } = req.body;
    try {
        const creatorId = req.user.uid;
        const activityData = {
            title, description, creatorId, groupSizeMin, groupSizeMax, isIndoorFlag: indoor,
            costs, location, websiteUrl, seasons, weathers, leadMemoryId
        };

        const result = await createUserActivity(activityData);
        res.json({
            message: 'Activity created successfully',
            activityId: result.activityId
        });
    } catch (error) {
        next(error);
    }
});

/**
 * PUT update activity with files
 * @route PUT /update-activity/:id
 * @description Updates an activity with file URLs
 */
router.put('/update-activity/:id', authenticateFirebaseToken, validateUpdateActivity, handleValidationErrors, async (req, res, next) => {
    const { id } = req.params;
    const { titlePictureUrl } = req.body;

    try {
        // Verify user owns this activity (could be middleware)
        await updateActivityWithFiles(id, titlePictureUrl);
        res.json({ message: 'Activity updated with files successfully' });
    } catch (error) {
        next(error);
    }
});

/**
 * PUT archive activity
 * @route PUT /archive-activity/:id
 * @description Archives an existing activity so it no longer gets shown
 */
router.put('/archive-activity/:id', authenticateFirebaseToken, handleValidationErrors, async (req, res, next) => {
    const { id } = req.params;

    try {
        await archiveActivity(id);
        res.json({ message: 'Activity arcived successfully' });
    } catch (error) {
        next(error);
    }
});

/**
 * PUT new thumbmail url activity
 * @route PUT /update-thumbmail/:id
 * @description Updates the thumbmails url after it got changed
 */
router.put('/update-thumbmail/:id', authenticateFirebaseToken, handleValidationErrors, async (req, res, next) => {
    const { id } = req.params;
    const { imageUrl } = req.body;

    try {
        await updateThumbmail(id, imageUrl);
        res.json({ message: 'Activity Thumbmail updated successfully' });
    } catch (error) {
        next(error);
    }
});

/**
 * PUT update activity
 * @route PUT /update-user-activity/:activityId
 * @description Updates an existing activity with new details
 */
router.put('/update-user-activity/:activityId', authenticateFirebaseToken, validateUserCreateActivity, handleValidationErrors, async (req, res, next) => {
    const activityId = parseInt(req.params.activityId, 10);
    const { title, description, groupSizeMin, groupSizeMax, indoor_outdoor_flag, costs, websiteUrl, season, weather, location, leadMemoryId } = req.body;

    try {
        const creatorId = req.user.uid;

        const updatedActivityData = {
            activityId,
            title,
            description,
            creatorId,
            groupSizeMin,
            groupSizeMax,
            isIndoorFlag: indoor_outdoor_flag,
            costs,
            websiteUrl,
            seasons: season,
            weathers: weather,
            location,
            leadMemoryId
        };

        await updateUserActivity(updatedActivityData);

        res.json({ message: 'Activity updated successfully' });
    } catch (error) {
        next(error);
    }
});

/**
 * PUT update memory activity
 * @route PUT /update-memory-activity/:memoryId
 * @description Updates the activity assotiated with a memory
 */
router.put('/update-memory-activity/:memoryId', authenticateFirebaseToken, handleValidationErrors, async (req, res, next) => {
    const memoryId = parseInt(req.params.memoryId, 10);
    const { activityId } = req.body;

    try {
        await updateMemoryActivity(activityId, memoryId);

        res.json({ message: 'Memory Activity updated successfully' });
    } catch (error) {
        next(error);
    }
});

/**
 * POST finalize activity
 * @route POST /finalize-activity/:id
 * @description Finalizes activity creation (optional cleanup steps)
 */
router.post('/finalize-activity/:id', authenticateFirebaseToken, async (req, res, next) => {
    const { id } = req.params;

    try {
        // Verify user owns this activity (could be middleware)
        await finalizeActivity(id);
        res.json({ message: 'Activity finalized successfully' });
    } catch (error) {
        next(error);
    }
});

module.exports = router;