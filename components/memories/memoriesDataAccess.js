const db = require('../../config/db');
const crypto = require('crypto');
const { NotFoundError, ConflictError } = require('../../domain/errors/customErrors'); // adjust path

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Date filter shared by all list queries. `alias` is always a hard-coded table
 * alias from this file, never user input.
 */
const buildDateCondition = (filter, alias) => {
  const start = `${alias}.memory_date`;
  const end = `${alias}.memory_end_date`;

  switch (filter) {
    case 'future': // not started yet, or no start date
      return ` AND (${start} > CURDATE() OR ${start} IS NULL)`;
    case 'active': // started and not finished (no end date = single day)
      return ` AND ${start} <= CURDATE() AND COALESCE(${end}, ${start}) >= CURDATE()`;
    case 'past': // has a start date and the end (or start) is before today
      return ` AND ${start} IS NOT NULL AND COALESCE(${end}, ${start}) < CURDATE()`;
    default:
      return '';
  }
};

/** Runs fn(conn) in a transaction. Rolls back on any error and always releases the connection. */
const withTransaction = async (fn) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (error) {
    try {
      await conn.rollback();
    } catch (_) {
      // keep the original error
    }
    throw error;
  } finally {
    conn.release();
  }
};

/** Uses the caller's connection/transaction if given, otherwise starts its own. */
const runInTransaction = (conn, fn) => (conn ? fn(conn) : withTransaction(fn));

const fetchAddedMemoriesFromDB = async (userId, ascending, page, pageSize, filter) => {
  const orderDirection = ascending ? 'ASC' : 'DESC';
  const offset = page * pageSize;

  // Count and data query share the same FROM/WHERE, so `total` always matches the rows.
  // EXISTS instead of JOIN + DISTINCT: no duplicates possible, no DISTINCT over memories.*
  const fromWhere = `
    FROM memories
    JOIN users ON memories.user_id = users.user_id
    JOIN location ON memories.location_id = location.location_id
    WHERE memories.user_id != ?
      AND EXISTS (
        SELECT 1 FROM user_has_memory uhm
        WHERE uhm.memory_id = memories.memory_id AND uhm.user_id = ?
      )${buildDateCondition(filter, 'memories')}`;

  const params = [userId, userId];

  const [[countResult]] = await db.query(`SELECT COUNT(*) AS total ${fromWhere}`, params);

  // memory_id as tie-breaker keeps pagination stable when dates are equal / NULL
  const [rows] = await db.query(
    `SELECT memories.*, users.name AS username, location.latitude, location.longitude
     ${fromWhere}
     ORDER BY memories.memory_date ${orderDirection}, memories.memory_id ${orderDirection}
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  return { data: rows, total: countResult.total, page, pageSize };
};

const fetchUserAllMemoriesFromDB = async (userId, { ascending, page, pageSize, filter, search, pinnedOnly }) => {
  const orderDirection = ascending ? 'ASC' : 'DESC';
  const offset = page * pageSize;

  const dateCondition = buildDateCondition(filter, 'm');

  // Optional filters. The params are pushed in the SAME order as the
  // placeholders appear in the SQL (access -> search -> pinned).
  let optionalConditions = '';
  const optionalParams = [];

  if (search) {
    // escape LIKE wildcards so "100%" or "a_b" are matched literally
    // (backslash is MySQL's default LIKE escape character)
    const escaped = search.replace(/[\\%_]/g, '\\$&');
    optionalConditions += ' AND m.title LIKE ?';
    optionalParams.push(`%${escaped}%`);
  }

  if (pinnedOnly) {
    optionalConditions += `
      AND EXISTS (
        SELECT 1 FROM favourite_memories fp
        WHERE fp.memory_id = m.memory_id AND fp.user_id = ?
      )`;
    optionalParams.push(userId);
  }

  // EXISTS instead of LEFT JOIN + DISTINCT: no duplicate rows possible
  const accessCondition = `
    (m.user_id = ? OR EXISTS (
      SELECT 1 FROM user_has_memory uhm
      WHERE uhm.memory_id = m.memory_id AND uhm.user_id = ?
    ))`;

  const countQuery = `
    SELECT COUNT(*) AS total
    FROM memories m
    WHERE ${accessCondition}${dateCondition}${optionalConditions}`;

  // memory_id as tie-breaker keeps pagination stable when dates are equal / NULL
  const memoryQuery = `
    SELECT m.memory_id, m.title, m.title_pic, m.memory_date, m.memory_end_date,
      EXISTS (
        SELECT 1 FROM favourite_memories fm
        WHERE fm.memory_id = m.memory_id AND fm.user_id = ?
      ) AS is_pinned
    FROM memories m
    WHERE ${accessCondition}${dateCondition}${optionalConditions}
    ORDER BY m.memory_date ${orderDirection}, m.memory_id ${orderDirection}
    LIMIT ? OFFSET ?`;

  const crewQuery = `
    SELECT
      participants.memory_id,
      u.user_id AS crew_user_id,
      u.name AS crew_name,
      u.email AS crew_email,
      u.dob AS crew_dob,
      u.gender AS crew_gender,
      u.profilepic AS crew_profilepic,
      u.profilepic_thumb AS crew_profilepic_thumb,
      u.country AS crew_country,
      (u.user_id = m.user_id) AS is_creator
    FROM (
      SELECT memory_id, user_id FROM user_has_memory
      WHERE status = 'friend' AND memory_id IN (?)
      UNION
      SELECT memory_id, user_id FROM memories WHERE memory_id IN (?)
    ) AS participants
    INNER JOIN memories AS m ON m.memory_id = participants.memory_id
    INNER JOIN users AS u ON u.user_id = participants.user_id
    ORDER BY participants.memory_id, is_creator DESC, u.name ASC`;

  const [[countResult]] = await db.query(countQuery, [userId, userId, ...optionalParams]);
  const [memoryRows] = await db.query(memoryQuery, [userId, userId, userId, ...optionalParams, pageSize, offset]);

  let crewRows = [];
  if (memoryRows.length > 0) {
    const memoryIds = memoryRows.map((r) => r.memory_id);
    [crewRows] = await db.query(crewQuery, [memoryIds, memoryIds]);
  }

  return { memoryRows, crewRows, total: countResult.total };
};

const fetchSinglePlannedMemoryFromDB = async (memoryId) => {
  // No date filter here: the workspace must keep working while the trip is live.
  const queryText = `
    SELECT
      m.memory_id,
      m.title,
      DATE_FORMAT(m.memory_date, '%Y-%m-%d') AS memory_date,
      DATE_FORMAT(m.memory_end_date, '%Y-%m-%d') AS memory_end_date,
      l.location_id,
      l.latitude AS location_lat,
      l.longitude AS location_lng,
      l.locality AS location_city,
      l.country AS location_country,
      l.alpha_2_codes AS location_country_code,
      crew.user_id AS crew_user_id,
      crew.name AS crew_name,
      crew.email AS crew_email,
      crew.dob AS crew_dob,
      crew.gender AS crew_gender,
      crew.profilepic AS crew_profilepic,
      crew.profilepic_thumb AS crew_profilepic_thumb,
      crew.country AS crew_country,
      crew.is_creator,
      crew.is_placeholder
    FROM memories AS m
    LEFT JOIN location l
      ON l.location_id = m.location_id AND m.location_id <> 1
    INNER JOIN (
      SELECT uhm.memory_id, u.user_id, u.name, u.email, u.dob, u.gender,
             u.profilepic, u.profilepic_thumb, u.country,
             FALSE AS is_creator, FALSE AS is_placeholder
      FROM user_has_memory uhm
      JOIN users u ON uhm.user_id = u.user_id
      WHERE uhm.status = 'friend' AND uhm.memory_id = ?

      UNION ALL

      SELECT mc.memory_id, u.user_id, u.name, u.email, u.dob, u.gender,
             u.profilepic, u.profilepic_thumb, u.country,
             TRUE AS is_creator, FALSE AS is_placeholder
      FROM memories mc
      JOIN users u ON mc.user_id = u.user_id
      WHERE mc.memory_id = ?

      UNION ALL

      SELECT phm.memory_id, p.id AS user_id, p.name, NULL, NULL, NULL,
             NULL, NULL, NULL,
             FALSE AS is_creator, TRUE AS is_placeholder
      FROM placeholder_has_memory phm
      JOIN placeholders p ON phm.placeholder_id = p.id
      WHERE phm.memory_id = ?
    ) AS crew ON m.memory_id = crew.memory_id
    WHERE m.memory_id = ?`;

  const [result] = await db.query(queryText, [memoryId, memoryId, memoryId, memoryId]);
  return result;
};

const fetchMemoriesSearchDataFromDB = async (userId, includeShared) => {
  if (includeShared) {
    // Created by the user OR shared with the user. Only finished memories.
    const [rows] = await db.query(
      `SELECT m.memory_id, m.title, m.text
       FROM memories m
       WHERE (m.user_id = ? OR EXISTS (
               SELECT 1 FROM user_has_memory uhm
               WHERE uhm.memory_id = m.memory_id AND uhm.user_id = ?
             ))
         AND m.memory_date IS NOT NULL
         AND COALESCE(m.memory_end_date, m.memory_date) < NOW()`,
      [userId, userId]
    );
    return rows;
  }

  // Only memories created by the user
  const [rows] = await db.query(
    'SELECT memory_id, title, text FROM memories WHERE user_id = ?',
    [userId]
  );
  return rows;
};

const fetchMemoryByIdFromDB = async (memoryId) => {
  const [rows] = await db.query('SELECT * FROM memories WHERE memory_id = ?', [memoryId]);
  return rows.length > 0 ? rows[0] : null;
};

const fetchMemoryFriendsFromDB = async (memoryId, userId) => {
  const [rows] = await db.query(
    `SELECT u.name, u.user_id, u.dob, u.profilepic, u.country
     FROM users u
     INNER JOIN user_has_memory um ON u.user_id = um.user_id
     WHERE um.memory_id = ? AND u.user_id != ?`,
    [memoryId, userId]
  );
  return rows;
};

const fetchMemoryDetailFriends = async (memoryId, userId) => {
  const query = `
    SELECT u.user_id, u.name, u.dob, u.profilepic, u.country,
      CASE
        WHEN f1.status IS NOT NULL THEN f1.status
        WHEN f2.status IS NOT NULL THEN f2.status
        ELSE 'none'
      END AS friendship_status
    FROM user_has_memory AS uh
    JOIN users AS u ON uh.user_id = u.user_id
    LEFT JOIN friendships AS f1 ON (f1.user_id1 = u.user_id AND f1.user_id2 = ?)
    LEFT JOIN friendships AS f2 ON (f2.user_id1 = ? AND f2.user_id2 = u.user_id)
    WHERE uh.memory_id = ?`;

  const [rows] = await db.execute(query, [userId, userId, memoryId]);
  return rows;
};

const getSharedMemoriesCount = async (userId1, userId2) => {
  const query = `
    SELECT COUNT(DISTINCT m.memory_id) AS sharedMemoriesCount
    FROM memories AS m
    LEFT JOIN user_has_memory AS uh1 ON m.memory_id = uh1.memory_id AND uh1.user_id = ?
    LEFT JOIN user_has_memory AS uh2 ON m.memory_id = uh2.memory_id AND uh2.user_id = ?
    WHERE
      (uh1.user_id IS NOT NULL AND uh2.user_id IS NOT NULL)
      OR (m.user_id = ? AND uh2.user_id IS NOT NULL)
      OR (m.user_id = ? AND uh1.user_id IS NOT NULL)`;

  const [result] = await db.execute(query, [userId1, userId2, userId1, userId2]);
  return result[0]?.sharedMemoriesCount || 0;
};

/** Creator or added friend. */
const isCrewMemberDb = async (memoryId, userId) => {
  const [rows] = await db.query(
    `SELECT 1 FROM memories m
     WHERE m.memory_id = ?
       AND (m.user_id = ?
            OR EXISTS (SELECT 1 FROM user_has_memory uhm
                       WHERE uhm.memory_id = m.memory_id AND uhm.user_id = ?))
     LIMIT 1`,
    [memoryId, userId, userId]
  );
  return rows.length > 0;
};

// Same check, same argument order: kept as an alias so existing imports keep working.
const checkUserMemoryMembership = isCrewMemberDb;

const fetchMemoryByShareToken = async (token) => {
  const [rows] = await db.query(
    `SELECT m.*, u.name AS username, l.latitude, l.longitude
     FROM memories m
     JOIN users u ON m.user_id = u.user_id
     JOIN location l ON m.location_id = l.location_id
     WHERE m.share_token = ?`,
    [token]
  );
  return rows.length > 0 ? rows[0] : null;
};

const fetchUnclaimedPlaceholdersForMemory = async (memoryId) => {
  const [rows] = await db.query(
    `SELECT p.id, p.name
     FROM placeholders p
     JOIN placeholder_has_memory phm ON p.id = phm.placeholder_id
     WHERE phm.memory_id = ? AND p.claimed_by_user_id IS NULL`,
    [memoryId]
  );
  return rows;
};

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

const createMemoryInDB = async (
  { creator_id, title, description, location_id, memory_date, memory_end_date, title_pic, activity_id, create_request_id = null },
  conn = db
) => {
  const [result] = await conn.query(
    `INSERT INTO memories (user_id, title, text, location_id, memory_date, memory_end_date, title_pic, activity_id, create_request_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [creator_id, title, description, location_id, memory_date, memory_end_date, title_pic, activity_id, create_request_id]
  );
  return result.insertId;
};

const addUserToMemory = async (userId, memoryId, conn = db) => {
  await conn.query(
    'INSERT INTO user_has_memory (user_id, memory_id, status) VALUES (?, ?, ?)',
    [userId, memoryId, 'friend']
  );
};

/**
 * Add user via share link. Idempotent: if the user is already a member
 * (also when two requests race), it returns { alreadyMember: true }.
 */
const addUserToMemoryViaToken = async (userId, memoryId) => {
  try {
    await db.query(
      "INSERT INTO user_has_memory (user_id, memory_id, status) VALUES (?, ?, 'friend')",
      [userId, memoryId]
    );
    return { alreadyMember: false };
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return { alreadyMember: true };
    throw error;
  }
};

const updatePictureCountInDB = async (memoryId, pictureCount) => {
  const [result] = await db.execute(
    'UPDATE memories SET picture_count = ? WHERE memory_id = ?',
    [pictureCount, memoryId]
  );
  return result;
};

const updateMemoryTitleInDB = async (memoryId, newTitle) => {
  const [result] = await db.execute(
    'UPDATE memories SET title = ? WHERE memory_id = ?',
    [newTitle, memoryId]
  );
  return result;
};

const deleteFriendsByMemoryId = async (memoryId, conn = db) => {
  await conn.query('DELETE FROM user_has_memory WHERE memory_id = ?', [memoryId]);
};

const deleteMemoryById = async (memoryId, conn = db) => {
  const [result] = await conn.query('DELETE FROM memories WHERE memory_id = ?', [memoryId]);
  return result.affectedRows > 0;
};

/** Deletes the memory and its members atomically. Returns false if the memory doesn't exist. */
const deleteMemoryWithFriends = (memoryId) =>
  withTransaction(async (conn) => {
    await deleteFriendsByMemoryId(memoryId, conn);
    return deleteMemoryById(memoryId, conn);
  });

const deleteFriendFromMemory = async (userId, memoryId) => {
  await db.query(
    'DELETE FROM user_has_memory WHERE user_id = ? AND memory_id = ?',
    [userId, memoryId]
  );
};

/**
 * Generate or retrieve share token for a memory.
 * @throws {NotFoundError} memory does not exist
 */
const getOrCreateShareToken = async (memoryId) => {
  const [rows] = await db.query('SELECT share_token FROM memories WHERE memory_id = ?', [memoryId]);
  if (rows.length === 0) throw new NotFoundError('Memory not found');
  if (rows[0].share_token) return rows[0].share_token;

  // Only set the token if it is still NULL, so two parallel requests can't
  // overwrite each other's token. Then re-read to return the winner.
  const shareToken = crypto.randomBytes(32).toString('base64url');
  await db.query(
    'UPDATE memories SET share_token = ? WHERE memory_id = ? AND share_token IS NULL',
    [shareToken, memoryId]
  );

  const [[current]] = await db.query('SELECT share_token FROM memories WHERE memory_id = ?', [memoryId]);
  return current.share_token;
};

// ---------------------------------------------------------------------------
// Placeholders
// ---------------------------------------------------------------------------

/**
 * Transaction: adds the real user to the memory and removes the placeholder.
 * @throws {ConflictError} placeholder doesn't belong to this memory (e.g. already claimed)
 */
const claimPlaceholderTransactionDL = (userId, placeholderId, memoryId) =>
  withTransaction(async (conn) => {
    // 1. Remove the placeholder <-> memory relation. If nothing was removed, the
    //    placeholder is gone or belongs to another memory: don't join under false pretences.
    const [relation] = await conn.query(
      'DELETE FROM placeholder_has_memory WHERE placeholder_id = ? AND memory_id = ?',
      [placeholderId, memoryId]
    );
    if (relation.affectedRows === 0) {
      throw new ConflictError('This placeholder is no longer available', { code: 'PLACEHOLDER_UNAVAILABLE' });
    }

    // 2. Add user to memory
    await conn.query(
      `INSERT INTO user_has_memory (user_id, memory_id, status)
       VALUES (?, ?, 'friend')
       ON DUPLICATE KEY UPDATE status = 'friend'`,
      [userId, memoryId]
    );

    // 3. Delete placeholder record
    await conn.query('DELETE FROM placeholders WHERE id = ?', [placeholderId]);
  });

const createPlaceholderAndAssignToMemory = (placeholderData, memoryId, createdBy, conn) =>
  runInTransaction(conn, async (c) => {
    const placeholderId = crypto.randomUUID();
    const inviteToken = crypto.randomBytes(32).toString('hex');

    await c.query(
      'INSERT INTO placeholders (id, created_by, name, invite_token) VALUES (?, ?, ?, ?)',
      [placeholderId, createdBy, placeholderData.name, inviteToken]
    );
    await c.query(
      'INSERT INTO placeholder_has_memory (placeholder_id, memory_id) VALUES (?, ?)',
      [placeholderId, memoryId]
    );

    return {
      id: placeholderId,
      name: placeholderData.name,
      email: placeholderData.email,
      inviteToken,
    };
  });

/**
 * Removes the placeholder from this memory and deletes it.
 * Returns false (and deletes nothing) if the placeholder isn't linked to this memory.
 */
const deletePlaceholderFromMemoryDL = (placeholderId, memoryId, conn) =>
  runInTransaction(conn, async (c) => {
    const [relation] = await c.query(
      'DELETE FROM placeholder_has_memory WHERE placeholder_id = ? AND memory_id = ?',
      [placeholderId, memoryId]
    );
    if (relation.affectedRows === 0) return false;

    await c.query('DELETE FROM placeholders WHERE id = ?', [placeholderId]);
    return true;
  });

  const isMemoryOwnerDb = async (conn, memoryId, userId) => {
    const rows = await run(conn, `
      SELECT 1 AS ok
      FROM memories
      WHERE memory_id = ? AND user_id = ?
      LIMIT 1
    `, [memoryId, userId]);
    return rows.length > 0;
  };
  
  module.exports = {
    // ...existing exports
    isMemoryOwnerDb,
  };

module.exports = {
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
  deleteMemoryWithFriends,
  deleteFriendFromMemory,
  getOrCreateShareToken,
  isCrewMemberDb,
  fetchMemoryByShareToken,
  checkUserMemoryMembership,
  addUserToMemoryViaToken,
  fetchMemoriesSearchDataFromDB,
  createPlaceholderAndAssignToMemory,
  deletePlaceholderFromMemoryDL,
  claimPlaceholderTransactionDL,
  fetchUnclaimedPlaceholdersForMemory,
  createMemoryInDB,
  isMemoryOwnerDb,
};