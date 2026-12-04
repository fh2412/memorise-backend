const db = require('../../config/db');

const fetchBookmarkedActivitiesFromDatabase = async (userId) => {
    const query = `
    SELECT a.*
    FROM activity a
    JOIN is_bookmarked b ON a.id = b.activity_id
    WHERE b.user_id = ?
  `;

    const [rows] = await db.query(query, [userId]);
    return rows;
};

const insertBookmarkToDatabase = async (userId, activityId) => {
    const query = 'INSERT INTO is_bookmarked (user_id, activity_id) VALUES (?, ?)';

    const [result] = await db.query(query, [userId, activityId]);
    return result;
};

const deleteBookmarkFromDatabase = async (userId, activityId) => {
    const query = 'DELETE FROM is_bookmarked WHERE user_id = ? AND activity_id = ?';

    const [result] = await db.query(query, [userId, activityId]);
    return result;
};

module.exports = {
    fetchBookmarkedActivitiesFromDatabase,
    insertBookmarkToDatabase,
    deleteBookmarkFromDatabase
};