const { getFavouriteUserMemoryFromDB, getFavouriteMemoryFromDB, updateFavouriteMemoryInDB, insterFavouriteMemory, deleteFavouriteMemoryFromDB, deleteFavouriteMemoryAllFromDB } = require('./pinnedMemoriesDataAccess');

const getFavouriteMemories = async (userId) => {
    const memories = await getFavouriteUserMemoryFromDB(userId);
    return memories;
}

const getFavouriteMemory = async (memoryId) => {
    return await getFavouriteMemoryFromDB(memoryId);
};

const updateFavouriteMemory = async (userId, memoryIdToUpdate, updatedMemoryId) => {
    const updateResult = await updateFavouriteMemoryInDB(userId, memoryIdToUpdate, updatedMemoryId);

    if (updateResult.affectedRows === 0) {
        throw new Error('Favorite memory not found');
    }

    return { message: 'Favorite memory updated successfully' };
}

const createFavouriteMemory = async (userId, memoryId) => {
    return await insterFavouriteMemory(userId, memoryId);
};

const deleteFavouriteMemory = async (userId, memoryIdToDelete) => {
    const deleteResult = await deleteFavouriteMemoryFromDB(userId, memoryIdToDelete);

    if (deleteResult.affectedRows === 0) {
        throw new Error('Favorite memory not found');
    }

    return { message: 'Favorite memory deleted successfully' };

};

const deleteFavouriteMemoryAll = async (memoryId) => {
    return await deleteFavouriteMemoryAllFromDB(memoryId);
};

module.exports = {
    getFavouriteMemories,
    getFavouriteMemory,
    updateFavouriteMemory,
    createFavouriteMemory,
    deleteFavouriteMemory,
    deleteFavouriteMemoryAll,
}

