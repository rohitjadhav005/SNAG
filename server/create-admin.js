const { scryptSync, randomBytes } = require('node:crypto');
const pool = require('./db');

(async () => {
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = String(process.env.ADMIN_NAME || 'SNAG Admin').trim();
  if (!email || !email.includes('@') || password.length < 10) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 10 characters) in .env first.');
  }
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  const passwordHash = `scrypt:${salt}:${hash}`;
  const result = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'admin')
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash, role = 'admin'
     RETURNING id, email, role`,
    [name, email, passwordHash],
  );
  console.log(`Admin account ready: ${result.rows[0].email}`);
})().catch(error => {
  console.error('Could not create admin:', error.message);
  process.exitCode = 1;
}).finally(() => pool.end());
