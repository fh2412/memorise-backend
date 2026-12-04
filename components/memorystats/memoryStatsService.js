const {
    fetchMemoryCountFromDB,
    fetchMemoryCountByYearFromDB,
    fetchAddedMemoryCountFromDB,
    fetchFriendCountFromDB,
    fetchSharedMemoriesCountFromDB,
    fetchUserVisitedCountries,
  } = require('./memoryStatsDataAccess');
  
  const getUserDisplayStats = async (userId) => {
    const currentYear = new Date().getFullYear();
  
    const [memoryCount, yearCount, allCount, friendCount] = await Promise.all([
      fetchMemoryCountFromDB(userId),
      fetchMemoryCountByYearFromDB(userId, currentYear),
      fetchAddedMemoryCountFromDB(userId),
      fetchFriendCountFromDB(userId),
    ]);
  
    return {
      memoryCount: memoryCount.count,
      yearCount: yearCount.count,
      allCount, // already a number
      friendCount: friendCount.count,
    };
  };
  
  const getMemoryCountByUser = (userId) => fetchMemoryCountFromDB(userId);
  
  const getMemoryCountByUserForYear = (userId, year) => fetchMemoryCountByYearFromDB(userId, year);
  
  const getFriendCountByUser = (userId) => fetchFriendCountFromDB(userId);
  
  const getSharedMemoriesCount = (user1Id, user2Id) => fetchSharedMemoriesCountFromDB(user1Id, user2Id);
  
  const getVisitedCountries = (userId) => fetchUserVisitedCountries(userId);
  
  module.exports = {
    getUserDisplayStats,
    getMemoryCountByUser,
    getMemoryCountByUserForYear,
    getFriendCountByUser,
    getSharedMemoriesCount,
    getVisitedCountries,
  };