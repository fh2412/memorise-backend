const logger = require('../middleware/logger');
const db = require('./db');


const withTransaction = async (work) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (error) {
    try {
      await conn.rollback();
    } catch (rollbackError) {
      logger.error(`Data Access error; Rollback failed: ${rollbackError.message}`);
    }
    throw error;
  } finally {
    conn.release();
  }
};

module.exports = { withTransaction };