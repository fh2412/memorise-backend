const {
    getFriendsFromDB,
    getFriendshipStatusFromDB,
    getMissingMemoryFriendsFromDB,
    getPendingFriendsFromDB,
    getIngoingFriendRequestsFromDB,
    getFriendSuggestionsFromDB,
    insertFriendRequest,
    insertFriend,
    updateFriendRequestStatus,
    removeFriendFromDB
  } = require('./friendsDataAccess');
  const { getSharedMemoriesCount } = require('../memories/memoriesDataAccess');
  
  const getFriendsService = async (userId) => getFriendsFromDB(userId);
  
  const getFriendsWithSharedCount = async (userId) => {
    // Step 1: Get the list of friends
    const friends = await getFriendsFromDB(userId);
  
    // Step 2: Get shared memories count for each friend
    return Promise.all(
      friends.map(async (friend) => ({
        ...friend,
        sharedMemoriesCount: await getSharedMemoriesCount(userId, friend.user_id)
      }))
    );
  };
  
  const getFriendshipStatusService = async (userId1, userId2) => {
    const statusResults = await getFriendshipStatusFromDB(userId1, userId2);
  
    let result = 'empty';
    for (const row of statusResults) {
      if (row.status === 'accepted') {
        result = 'accepted';
        break;
      } else if (row.status === 'pending') {
        result = row.user_id1 == userId1 ? 'pending' : 'waiting';
      }
    }
  
    return result;
  };
  
  const getMissingMemoryFriendsService = async (userId, memoryId) =>
    getMissingMemoryFriendsFromDB(userId, memoryId);
  
  const getPendingFriendsService = async (userId) => getPendingFriendsFromDB(userId);
  
  const getIngoingFriendRequestsService = async (userId) => getIngoingFriendRequestsFromDB(userId);
  
  const getFriendSuggestionsService = async (userId) => getFriendSuggestionsFromDB(userId);
  
  const sendFriendRequestService = async (senderId, receiverId) => {
    await insertFriendRequest(senderId, receiverId);
  };
  
  const addFriendService = async (senderId, receiverId) => {
    await insertFriend(senderId, receiverId);
  };
  
  const acceptFriendRequestService = async (userId1, userId2) => {
    await updateFriendRequestStatus(userId1, userId2);
  };
  
  const removeFriend = async (userId1, userId2) => removeFriendFromDB(userId1, userId2);
  
  module.exports = {
    getFriendsService,
    getFriendshipStatusService,
    getMissingMemoryFriendsService,
    getPendingFriendsService,
    getIngoingFriendRequestsService,
    getFriendSuggestionsService,
    sendFriendRequestService,
    addFriendService,
    acceptFriendRequestService,
    removeFriend,
    getFriendsWithSharedCount
  };