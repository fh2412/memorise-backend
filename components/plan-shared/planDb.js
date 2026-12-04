const run = async (conn, query, params = []) => {
  const [rows] = await conn.query(query, params);
  return rows;
};

const inList = (values) => values.map(() => '?').join(',');
const toBool = (v) => Number(v) === 1;

const groupBy = (rows, key) => {
  const map = new Map();
  for (const r of rows) {
    if (!map.has(r[key])) map.set(r[key], []);
    map.get(r[key]).push(r);
  }
  return map;
};

module.exports = { run, inList, toBool, groupBy };