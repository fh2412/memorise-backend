const {
    fetchAllUsers,
    fetchUserById,
    fetchUserMemories,
    fetchUserCountry,
    fetchUserStorageData,
    searchUsersData,
    updateUserData,
    updateUserProfilePicData,
    deleteUserData,
    updateMobileUserData,
  } = require('./usersDataAccess');
  
  const getAllUsers = () => fetchAllUsers();
  
  const getUserById = (userId) => fetchUserById(userId);
  
  const getUserMemories = (userId) => fetchUserMemories(userId);
  
  const getUserCountry = (userId) => fetchUserCountry(userId);
  
  const getUserStorageData = (userId) => fetchUserStorageData(userId);
  
  const searchUsers = (userId, searchTerm) => searchUsersData(userId, searchTerm);
  
  const postCreateUser = async (email, displayName, password) => {
    const firebaseUser = await createFirebaseUser(email, displayName, password);
    const customToken = await generateCustomToken(firebaseUser.uid);
    await saveUserInDatabase(firebaseUser.uid, email);
  
    return { firebaseUid: firebaseUser.uid, token: customToken };
  };
  
  const updateUser = (userId, userDetails) => updateUserData(userId, userDetails);
  
  const updateMobileUser = (userId, userDetails) => updateMobileUserData(userId, userDetails);
  
  const updateUserProfilePic = (userId, profilepic, profilepic_thumb) =>
    updateUserProfilePicData(userId, profilepic, profilepic_thumb);
  
  const deleteUser = (userId) => deleteUserData(userId);
  
  module.exports = {
    getAllUsers,
    getUserById,
    getUserMemories,
    getUserCountry,
    searchUsers,
    postCreateUser,
    updateUser,
    updateUserProfilePic,
    deleteUser,
    getUserStorageData,
    updateMobileUser,
  };