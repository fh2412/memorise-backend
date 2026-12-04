const { updateUserStorageTakenDb } = require('./billingDataAccess')

const updateUserStorageTakenService = async (userId, changed_space) => {
    await updateUserStorageTakenDb(userId, changed_space);
};

module.exports = {
    updateUserStorageTakenService
};