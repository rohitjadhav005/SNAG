const fs = require('node:fs');
const path = require('node:path');
const pool = require('./db');

(async () => {
  try {
    const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await pool.query(sql);
    console.log('SNAG database schema is ready.');
  } finally {
    await pool.end();
  }
})().catch(error => {
  console.error('Database migration failed:', error.message);
  process.exitCode = 1;
});
