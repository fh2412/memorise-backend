const db = require('../../config/db');

const updateUserStorageTakenDb = async (userId, newSpace) => {
    const query = `
        UPDATE users
        SET used_storage_space = GREATEST(0, used_storage_space + ?)
        WHERE user_id = ?;
    `;
    await db.query(query, [newSpace, userId]);
};

module.exports = {
    updateUserStorageTakenDb
};