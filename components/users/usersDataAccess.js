const db = require('../../config/db');

const fetchAllUsers = async () => {
    const query = `SELECT * FROM users`;

    const [rows] = await db.query(query);
    return rows;
};

const fetchUserById = async (userId) => {
    const query = `SELECT * FROM users WHERE user_id = ?`;

    const [rows] = await db.query(query, [userId]);
    return rows.length > 0 ? rows[0] : null;
};

const fetchUserMemories = async (userId) => {
    const query = `
        SELECT m.* 
        FROM memories m 
        INNER JOIN user_has_memory um ON m.memory_id = um.memory_id
        WHERE um.user_id = ?`

    const [rows] = await db.query(query, [userId]);
    return rows.length > 0 ? rows : null;
};

const fetchUserCountry = async (userId) => {
    const query = `SELECT country FROM users WHERE user_id = ?`

    const [rows] = await db.query(query, [userId]);
    return rows.length > 0 ? rows[0] : null;
};

const fetchUserStorageData = async (userId) => {
    const query = `SELECT used_storage_space AS storageUsedBytes, account_type AS accountType FROM users WHERE user_id = ?`

    const [rows] = await db.query(query, [userId]);
    return rows.length > 0 ? rows[0] : null;
};

const searchUsersData = async (userId, searchTerm) => {
    const escapedTerm = `%${searchTerm.replace(/[\\%_&,/;'*!()+=${}:'<@\]^~|#?]/g, '\\$&')}%`;

    const query = `
      SELECT u.email, u.username, u.name, u.user_id, u.dob, u.profilepic
      FROM users u
      WHERE u.user_id <> ?
      AND u.user_id NOT IN (
        SELECT user_id1 FROM friendships WHERE user_id2 = ?
        UNION ALL
        SELECT user_id2 FROM friendships WHERE user_id1 = ?
      )
      AND (
        u.email LIKE ? OR u.username LIKE ? OR u.name LIKE ?
      )
      LIMIT 5;
    `;

    const [results] = await db.query(query, [userId, userId, userId, escapedTerm, escapedTerm, escapedTerm]);
    return results;
};

const updateUserData = async (userId, { name, bio, dob, gender, country, country_cca2, username, instagram }) => {
    const query = `
      UPDATE users 
      SET name = ?, bio = ?, dob = ?, gender = ?, country = ?, country_cca2 = ?, username = ?, instagram = ?
      WHERE user_id = ?
    `;

    await db.query(query, [name, bio, dob, gender, country, country_cca2, username, instagram, userId]);
};

const updateMobileUserData = async (userId, { name, bio, dob, gender }) => {
    const query = `
      UPDATE users 
      SET name = ?, bio = ?, dob = ?, gender = ?
      WHERE user_id = ?
    `;

    await db.query(query, [name, bio, dob, gender, userId]);
};

const updateUserProfilePicData = async (userId, profilepic, profilepic_thumb) => {
    const query = `UPDATE users SET profilepic = ?, profilepic_thumb = ? WHERE user_id = ?`;

    await db.query(query, [profilepic, profilepic_thumb, userId]);
};

const deleteUserData = async (userId) => {
    const query = 'DELETE FROM users WHERE user_id = ?';

    await db.query(query, [userId]);
};


module.exports = {
    fetchAllUsers,
    fetchUserById,
    fetchUserMemories,
    fetchUserCountry,
    searchUsersData,
    updateUserData,
    updateUserProfilePicData,
    deleteUserData,
    fetchUserStorageData,
    updateMobileUserData
};
