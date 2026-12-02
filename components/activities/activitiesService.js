const {
    addActivityToDatabase,
    fetchActivityDetailsFromDatabase,
    fetchActivitySeasonsFromDatabase,
    fetchActivityWeatherFromDatabase,
    fetchActivityLocationFromDatabase,
    fetchAllActivitiesFromDatabase,
    addUserActivityToDatabase,
    addLocationToDatabase,
    addWeatherRelationsToDatabase,
    addSeasonRelationsToDatabase,
    updateActivityFiles,
    setActivityToActive,
    fetchAllUserActivitiesFromDatabase,
    fetchSuggestedActivitiesFromDatabase,
    fetchFilteredActivitiesFromDatabase,
    fetchActivityCreatorNameFromDatabase,
    fetchActivityMemoryCountFromDatabase,
    updateMemoriesActivityId,
    fetchUserActivityCountFromDatabase,
    archiveActivityDatabase,
    updateActivityInDatabase,
    deleteWeatherRelations,
    deleteSeasonRelations,
    updateActivityThumbmailDatabase,
    fetchUsersBookmarkedActivitiesFromDatabase,
    updateMemoryActivityInDatabase
  } = require('./activitiesDataAccess');
  const { updateLocation } = require('../locations/locationsDataAccess');
  
  const createActivity = async (title) => addActivityToDatabase(title);
  
  const getActivityDetails = async (activityId) => {
    const activity = await fetchActivityDetailsFromDatabase(activityId);
  
    if (!activity) {
      return null;
    }
  
    // Fetch related data in parallel
    const [seasons, weatherConditions, location] = await Promise.all([
      fetchActivitySeasonsFromDatabase(activityId),
      fetchActivityWeatherFromDatabase(activityId),
      fetchActivityLocationFromDatabase(activity.locationId)
    ]);
  
    // Combine all data
    return {
      ...activity,
      seasons,
      weatherConditions,
      location
    };
  };
  
  const getActivityCreatorDetails = async (activityId, userId) => {
    const creator_name = await fetchActivityCreatorNameFromDatabase(userId);
    const created_activities_count = await fetchActivityMemoryCountFromDatabase(activityId);
  
    if (!creator_name) {
      return null;
    }
  
    return {
      ...creator_name,
      created_activities_count,
    };
  };
  
  const getAllActivities = async () => fetchAllActivitiesFromDatabase();
  
  const getAllUserActivities = async (userId) => fetchAllUserActivitiesFromDatabase(userId);
  
  const getSuggestedActivity = async (userId) => fetchSuggestedActivitiesFromDatabase(userId);
  
  const getBookmarkedActivities = async (userId) => fetchUsersBookmarkedActivitiesFromDatabase(userId);
  
  const getFilteredActivities = async (filter, userId) => fetchFilteredActivitiesFromDatabase(filter, userId);
  
  const getUserActivityStats = async (userId) => {
    const activity_count = await fetchUserActivityCountFromDatabase(userId);
  
    if (!activity_count) {
      return null;
    }
  
    //const stars_count = await fetchUserActivityStarsCountFromDatabase(userId);
    const stars_count = 0;
  
    return {
      ...activity_count,
      stars_count,
    };
  };
  
  /**
   * Creates a new activity with all related data
   * @param {Object} activityData - All data needed for activity creation
   * @returns {Promise<Object>} Object with activityId
   */
  const createUserActivity = async (activityData) => {
    // Note: If your database supports transactions, you should implement them here
  
    // 1. If location provided, create it
    let locationId = null;
    if (activityData.location.longitude !== 0 && activityData.location.latitude !== 0) {
      locationId = await addLocationToDatabase(activityData.location);
    } else {
      locationId = 1;
    }
  
    // 2. Create activity
    const activityId = await addUserActivityToDatabase({
      title: activityData.title,
      description: activityData.description,
      creatorId: activityData.creatorId,
      groupSizeMin: activityData.groupSizeMin,
      groupSizeMax: activityData.groupSizeMax,
      isIndoorFlag: activityData.isIndoorFlag,
      prize: activityData.costs,
      locationId: locationId,
      websiteUrl: activityData.websiteUrl,
      leadMemoryId: activityData.leadMemoryId
    });
  
    // 3. Add weather relations if provided
    if (activityData.weathers && activityData.weathers.length > 0) {
      await addWeatherRelationsToDatabase(activityId, activityData.weathers);
    }
  
    // 4. Add season relations if provided
    if (activityData.seasons && activityData.seasons.length > 0) {
      await addSeasonRelationsToDatabase(activityId, activityData.seasons);
    }
  
    // 5. Update Lead Memories Activity ID
    if (activityData.leadMemoryId) {
      await updateMemoriesActivityId(activityId, activityData.leadMemoryId);
    }
  
    return { activityId };
  };
  
  /**
   * Updates an activity with file URLs
   * @param {string|number} activityId - The ID of the activity
   * @param {string} titlePictureUrl - URL of the title picture
   * @returns {Promise<void>}
   */
  const updateActivityWithFiles = async (activityId, titlePictureUrl) => {
    await updateActivityFiles(activityId, titlePictureUrl);
  };
  
  const archiveActivity = async (activityId) => {
    await archiveActivityDatabase(activityId);
  };
  
  const updateThumbmail = async (activityId, imageUrl) => {
    await updateActivityThumbmailDatabase(activityId, imageUrl);
  };
  
  const updateUserActivity = async (activityData) => {
    if (activityData.location.location_id !== 1) {
      await updateLocation(activityData.location.location_id, {
        lng: activityData.location.longitude,
        lat: activityData.location.latitude,
        l_country: '',
        l_city: ''
      });
    } else if (activityData.location.latitude !== "32.714377" && activityData.location.longitude !== "-17.005173") {
      activityData.location.location_id = await addLocationToDatabase(activityData.location);
    }
  
    await updateActivityInDatabase({
      activityId: activityData.activityId,
      title: activityData.title,
      description: activityData.description,
      groupSizeMin: activityData.groupSizeMin,
      groupSizeMax: activityData.groupSizeMax,
      isIndoorFlag: activityData.isIndoorFlag,
      prize: activityData.costs,
      locationId: activityData.location.location_id,
      websiteUrl: activityData.websiteUrl,
      leadMemoryId: activityData.leadMemoryId
    });
  
    // Update related data
    if (activityData.weathers && activityData.weathers.length > 0) {
      await deleteWeatherRelations(activityData.activityId);
      await addWeatherRelationsToDatabase(activityData.activityId, activityData.weathers);
    }
  
    if (activityData.seasons && activityData.seasons.length > 0) {
      await deleteSeasonRelations(activityData.activityId);
      await addSeasonRelationsToDatabase(activityData.activityId, activityData.seasons);
    }
  
    if (activityData.leadMemoryId) {
      await updateMemoriesActivityId(activityData.activityId, activityData.leadMemoryId);
    }
  };
  
  const updateMemoryActivity = async (activityId, memoryId) => {
    await updateMemoryActivityInDatabase(memoryId, activityId);
  };
  
  /**
   * Finalizes an activity after creation
   * @param {string|number} activityId - The ID of the activity
   * @returns {Promise<void>}
   */
  const finalizeActivity = async (activityId) => {
    await setActivityToActive(activityId);
  };
  
  module.exports = {
    createActivity,
    getActivityDetails,
    getAllActivities,
    createUserActivity,
    updateActivityWithFiles,
    finalizeActivity,
    getAllUserActivities,
    getSuggestedActivity,
    getFilteredActivities,
    getActivityCreatorDetails,
    getUserActivityStats,
    archiveActivity,
    updateUserActivity,
    updateThumbmail,
    getBookmarkedActivities,
    updateMemoryActivity
  };