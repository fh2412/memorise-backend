const {
    fetchAddedMemoriesFromDB,
    fetchUserAllMemoriesFromDB,
    fetchSinglePlannedMemoryFromDB,
    fetchMemoryByIdFromDB,
    fetchMemoryFriendsFromDB,
    fetchMemoryDetailFriends,
    getSharedMemoriesCount,
    addUserToMemory,
    updatePictureCountInDB,
    updateMemoryTitleInDB,
    deleteFriendFromMemory,
    getOrCreateShareToken,
    fetchMemoryByShareToken,
    checkUserMemoryMembership,
    addUserToMemoryViaToken,
    fetchMemoriesSearchDataFromDB,
    createPlaceholderAndAssignToMemory,
    deletePlaceholderFromMemoryDL,
    isCrewMemberDb,
    claimPlaceholderTransactionDL,
    fetchUnclaimedPlaceholdersForMemory,
    isMemoryOwnerDb,
    deleteMemoryById,
    deleteFriendsByMemoryId,
    withTransaction,
} = require('./memoriesDataAccess');
const { purgeMemoryPhotosTx, deleteMemoryStorageFolder } = require('../memory-uploads/memoryUploadsService');
const { memoryExistsDb } = require('../memory-uploads/memoryUploadsDatalink');
const { httpError } = require('../../middleware/errorHandling/httpError');
const { loadDestinations } = require('../plan-destination/planDestinationReader');
const db = require('../../config/db');
const { NotFoundError, ForbiddenError } = require('../../middleware/errorHandling/customErrors');

const SHARE_LINK_INVALID = 'SHARE_LINK_INVALID';


const getAddedMemories = (userId, ascending, page, pageSize, filter) =>
    fetchAddedMemoriesFromDB(userId, ascending, page, pageSize, filter);

const getUserAllMemories = async (userId, { ascending, page, pageSize, filter, search, pinnedOnly }) => {
    const { memoryRows, crewRows, total } =
        await fetchUserAllMemoriesFromDB(userId, { ascending, page, pageSize, filter, search, pinnedOnly });

    // Build the memories in the SAME order as the paginated query returned them
    const memoriesMap = new Map();
    for (const row of memoryRows) {
        memoriesMap.set(row.memory_id, {
            memory_id: row.memory_id,
            title: row.title,
            title_pic: row.title_pic,
            isPinned: Boolean(row.is_pinned),
            memory_date: row.memory_date ? new Date(row.memory_date) : null,
            memory_end_date: row.memory_end_date ? new Date(row.memory_end_date) : null,
            crew_members: [],
        });
    }

    // Attach the crew members to their memory
    for (const row of crewRows) {
        const memory = memoriesMap.get(row.memory_id);
        if (!memory) continue;

        memory.crew_members.push({
            user_id: row.crew_user_id,
            name: row.crew_name,
            email: row.crew_email,
            dob: row.crew_dob ? new Date(row.crew_dob) : null,
            gender: row.crew_gender,
            profilepic: row.crew_profilepic,
            profilepic_thumb: row.crew_profilepic_thumb,
            country: row.crew_country,
            isCreator: Boolean(row.is_creator),
            sharedMemoriesCount: 0,
        });
    }

    return {
        data: Array.from(memoriesMap.values()),
        total,
        page,
        pageSize,
    };
};


const getSinglePlannedMemory = async (memoryId, userId) => {
    // null (-> 404 in the controller) for non-members: don't reveal that the memory exists
    if (!(await isCrewMemberDb(memoryId, userId))) return null;

    const rows = await fetchSinglePlannedMemoryFromDB(memoryId);
    if (rows.length === 0) return null;

    const first = rows[0];
    const destination = (await loadDestinations(db, [Number(memoryId)])).get(Number(memoryId)) ?? null;

    return {
        memory_id: first.memory_id,
        title: first.title,
        memory_date: first.memory_date, // 'YYYY-MM-DD' | null
        memory_end_date: first.memory_end_date, // 'YYYY-MM-DD' | null
        destination,
        crew_members: rows.filter(r => r.crew_user_id).map(row => ({
            user_id: row.crew_user_id,
            name: row.crew_name,
            email: row.crew_email,
            dob: row.crew_dob ? new Date(row.crew_dob) : null,
            gender: row.crew_gender,
            profilepic: row.crew_profilepic,
            profilepic_thumb: row.crew_profilepic_thumb,
            country: row.crew_country,
            color: row.crew_color,
            isCreator: Boolean(row.is_creator),
            isPlaceholder: Boolean(row.is_placeholder),
            sharedMemoriesCount: 0,
            status: row.is_placeholder ? 'offline' : 'online',
        })),
    };
};

const getMemoriesSearchData = (userId, includeShared) =>
    fetchMemoriesSearchDataFromDB(userId, includeShared);

const getMemoryById = (memoryId) => fetchMemoryByIdFromDB(memoryId);

const getMemoryFriends = (memoryId, userId) => fetchMemoryFriendsFromDB(memoryId, userId);

const getFriendsWithSharedCount = async (memoryId, userId) => {
    const friends = await fetchMemoryDetailFriends(memoryId, userId);

    return Promise.all(friends.map(async (friend) => ({
        ...friend,
        sharedMemoriesCount: await getSharedMemoriesCount(userId, friend.user_id),
    })));
};

const addFriendsToMemory = async (friendIds, memoryId) => {
    for (const id of friendIds) {
        await addUserToMemory(id, memoryId);
    }
};

const updateMemoryPictureCount = async (memoryId, pictureCount) => {
    const result = await updatePictureCountInDB(memoryId, pictureCount);
    return result.affectedRows > 0;
};

const updateMemoryTitle = async (memoryId, newTitle) => {
    const result = await updateMemoryTitleInDB(memoryId, newTitle);
    return result.affectedRows > 0;
};

/**
 * Deletes a memory incl. photos, billing, members and Storage files.
 * DB part is atomic; Storage cleanup runs after the commit (best effort).
 * @returns {{ deleted: boolean, storageUsedBytes: number|null }}
 */
const deleteMemoryAndFriends = async (memoryId, requesterId) => {
    const result = await withTransaction(async (conn) => {
        // 1. Locks users → memory, checks existence + creator, frees storage, removes photo rows
        const purge = await purgeMemoryPhotosTx(conn, memoryId, requesterId);

        // 2. Existing deletes, same transaction
        await deleteFriendsByMemoryId(memoryId, conn);
        const deleted = await deleteMemoryById(memoryId, conn);

        return { deleted: Boolean(deleted), storageUsedBytes: purge.storageUsedBytes };
    });

    if (result.deleted) deleteMemoryStorageFolder(memoryId); // fire-and-forget, logs itself
    return result;
};

const removeFriendFromMemory = async (requesterId, userId, memoryId) => {
    const requesterIsOwner = await isMemoryOwnerDb(db, memoryId, requesterId);

    if (requesterIsOwner) {
        if (userId === requesterId) {
            throw httpError(400, 'The owner cannot be removed from their own memory', 'OWNER_CANNOT_BE_REMOVED');
        }
    } else {
        if (!(await memoryExistsDb(db, memoryId))) {
            throw httpError(404, 'Memory not found', 'MEMORY_NOT_FOUND');
        }
        if (requesterId !== userId) {
            throw httpError(403, 'You can only remove yourself from this memory', 'FORBIDDEN');
        }
    }

    await deleteFriendFromMemory(userId, memoryId);
};

/**
 * Generate or retrieve share link for a memory
 * @throws {NotFoundError} memory does not exist
 * @throws {ForbiddenError} user is not a member of the memory
 */
const generateShareLink = async (memoryId, userId) => {
    const memory = await fetchMemoryByIdFromDB(memoryId);
    if (!memory) throw new NotFoundError('Memory not found');

    // Creator or member may share
    const isMember = await checkUserMemoryMembership(memoryId, userId);
    if (!isMember) throw new ForbiddenError('User does not have permission to share this memory');

    const shareToken = await getOrCreateShareToken(memoryId);

    // The frontend URL is added in the controller
    return { shareToken, memoryId };
};

const validateShareToken = async (token, userId = null) => {
    const memory = await fetchMemoryByShareToken(token);
    if (!memory) return { valid: false };

    const alreadyMember = userId
        ? await checkUserMemoryMembership(memory.memory_id, userId)
        : false;

    // Determine if this is a past memory or an upcoming trip
    const isPast = memory.memory_date ? new Date(memory.memory_date) < new Date() : false;

    const placeholders = await fetchUnclaimedPlaceholdersForMemory(memory.memory_id);

    return {
        valid: true,
        memoryId: memory.memory_id,
        title: memory.title,
        alreadyMember,
        isPast,
        placeholders,
    };
};

/**
 * Join a memory via share token
 * @throws {NotFoundError} token is invalid or expired
 */
const joinMemoryViaToken = async (token, userId, placeholderId = null) => {
    const memory = await fetchMemoryByShareToken(token);
    if (!memory) throw new NotFoundError('Invalid or expired share link', { code: SHARE_LINK_INVALID });

    const isPast = memory.memory_date ? new Date(memory.memory_date) < new Date() : false;
    const targetRoute = isPast ? `/memories/${memory.memory_id}` : `/planning/${memory.memory_id}`;

    // Already creator or member?
    const alreadyMember = await checkUserMemoryMembership(memory.memory_id, userId);
    if (alreadyMember) {
        return {
            message: 'You are already a member of this trip',
            alreadyMember: true,
            memoryId: memory.memory_id,
            targetRoute,
        };
    }

    // Join or claim
    if (placeholderId) {
        await claimPlaceholderTransactionDL(userId, placeholderId, memory.memory_id);
    } else {
        await addUserToMemoryViaToken(userId, memory.memory_id);
    }

    return {
        message: 'Successfully joined memory',
        alreadyMember: false,
        memoryId: memory.memory_id,
        targetRoute,
    };
};

/**
 * Check if user is a member of a memory
 */
const checkMembership = async (memoryId, userId) => {
    const isMember = await checkUserMemoryMembership(memoryId, userId);
    return { isMember };
};

const addPlaceholdersToMemory = async (placeholders, memoryId, createdBy) => {
    const createdPlaceholders = [];
    for (const placeholderData of placeholders) {
        createdPlaceholders.push(await createPlaceholderAndAssignToMemory(placeholderData, memoryId, createdBy));
    }
    return createdPlaceholders;
};

const removePlaceholderFromMemory = (placeholderId, memoryId) =>
    deletePlaceholderFromMemoryDL(placeholderId, memoryId);

module.exports = {
    getAddedMemories,
    getSinglePlannedMemory,
    getUserAllMemories,
    getMemoriesSearchData,
    getMemoryById,
    getMemoryFriends,
    getFriendsWithSharedCount,
    addFriendsToMemory,
    updateMemoryPictureCount,
    updateMemoryTitle,
    deleteMemoryAndFriends,
    removeFriendFromMemory,
    generateShareLink,
    validateShareToken,
    joinMemoryViaToken,
    checkMembership,
    addPlaceholdersToMemory,
    removePlaceholderFromMemory,
};