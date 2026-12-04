// New queries for editing a memory. All functions run inside a transaction (`conn`).

const updateMemoryFieldsDb = async (conn, memoryId, { title, text, startDate, endDate }) => {
  await conn.query(
    `UPDATE memories
     SET title = ?, text = ?, memory_date = ?, memory_end_date = ?
     WHERE memory_id = ?`,
    [title, text, startDate, endDate, memoryId]
  );
};

const setMemoryLocationDb = async (conn, memoryId, locationId) => {
  await conn.query('UPDATE memories SET location_id = ? WHERE memory_id = ?', [locationId, memoryId]);
};

/** Real users linked to the memory (all statuses). */
const listMemoryUserIdsDb = async (conn, memoryId) => {
  const [rows] = await conn.query('SELECT user_id FROM user_has_memory WHERE memory_id = ?', [memoryId]);
  return rows.map((r) => r.user_id);
};

const removeUserFromMemoryDb = async (conn, memoryId, userId) => {
  await conn.query('DELETE FROM user_has_memory WHERE memory_id = ? AND user_id = ?', [memoryId, userId]);
};

/**
 * Locks the memory row so concurrent date changes are serialised.
 * Dates come back as 'YYYY-MM-DD' strings (DATE_FORMAT), so they can be compared with === in the service.
 */
const findMemoryDatesForUpdateDb = async (conn, memoryId) => {
  const [rows] = await conn.query(
    `SELECT DATE_FORMAT(memory_date, '%Y-%m-%d') AS memory_date,
            DATE_FORMAT(memory_end_date, '%Y-%m-%d') AS memory_end_date
     FROM memories
     WHERE memory_id = ?
     FOR UPDATE`,
    [memoryId]
  );
  return rows[0] ?? null;
};

const updateMemoryDatesDb = async (conn, memoryId, startDate, endDate) => {
  await conn.query(
    'UPDATE memories SET memory_date = ?, memory_end_date = ? WHERE memory_id = ?',
    [startDate, endDate, memoryId]
  );
};

module.exports = {
  updateMemoryFieldsDb,
  setMemoryLocationDb,
  listMemoryUserIdsDb,
  removeUserFromMemoryDb,
  findMemoryDatesForUpdateDb,
  updateMemoryDatesDb,
};