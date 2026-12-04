const {
    fetchBookmarkedActivitiesFromDatabase,
    insertBookmarkToDatabase,
    deleteBookmarkFromDatabase
} = require('./bookmarkingDataAccess');

const getBookmarkedActivities = async (userId) => {
    const activities = await fetchBookmarkedActivitiesFromDatabase(userId);
    return activities ?? [];
};

const addBookmark = async (userId, activityId) =>
    insertBookmarkToDatabase(userId, activityId);

const removeBookmark = async (userId, activityId) =>
    deleteBookmarkFromDatabase(userId, activityId);

module.exports = {
    getBookmarkedActivities,
    addBookmark,
    removeBookmark
};