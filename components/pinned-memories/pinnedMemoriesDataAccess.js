const db = require('../../config/db');

const getFavouriteUserMemoryFromDB = async (userId) => {
    const query = ` SELECT m.*
        FROM favourite_memories fm
        INNER JOIN memories m ON fm.memory_id = m.memory_id
        WHERE fm.user_id = ?`;

    const [rows] = await db.query(query, [userId]);

    return rows;
};

const getFavouriteMemoryFromDB = async (memoryId) => {
    const query = `SELECT * FROM favourite_memories WHERE memory_id = ?`;

    const [rows] = await db.query(query, [memoryId]);
    return rows;
};

const updateFavouriteMemoryInDB = async (userId, memoryIdToUpdate, updatedMemoryId) => {
    const query = `
          UPDATE favourite_memories
          SET memory_id = ?
          WHERE user_id = ? AND memory_id = ?`;

    return await db.query(query, [updatedMemoryId, userId, memoryIdToUpdate]);
};

const insterFavouriteMemory = async (userId, memoryId) => {
    const query = `
        INSERT INTO favourite_memories (user_id, memory_id)
        VALUES (?, ?)`;

    return await db.query(query,
        [userId, memoryId]
    );
};

const deleteFavouriteMemoryFromDB = async (userId, memoryIdToDelete) => {
    const query = `DELETE FROM favourite_memories WHERE user_id = ? AND memory_id = ?`;

    return await db.query(query,
        [userId, memoryIdToDelete]
    );
};

const deleteFavouriteMemoryAllFromDB = async (memoryId) => {
    const query = `DELETE FROM favourite_memories WHERE memory_id = ?`;

    const [rows] = await db.query(query, [memoryId]);
    return rows;
};


module.exports = {
    getFavouriteUserMemoryFromDB,
    getFavouriteMemoryFromDB,
    updateFavouriteMemoryInDB,
    insterFavouriteMemory,
    deleteFavouriteMemoryFromDB,
    deleteFavouriteMemoryAllFromDB,
}