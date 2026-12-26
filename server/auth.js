const { createHmac, randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const scryptAsync = promisify(scrypt);

const secret = process.env.AUTH_SECRET;
if (!secret || secret.length < 32) {
  throw new Error('AUTH_SECRET must contain at least 32 characters.');
}

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await scryptAsync(password, salt, 64);
  return `scrypt:${salt}:${key.toString('hex')}`;
}

async function verifyPassword(password, saved) {
  const [algorithm, salt, keyHex] = String(saved || '').split(':');
  if (algorithm !== 'scrypt' || !salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = await scryptAsync(password, salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function signToken(user) {
  const payload = Buffer.from(JSON.stringify({
    sub: String(user.id), role: user.role, email: user.email || undefined, phone: user.phone || undefined,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
  })).toString('base64url');
  const signature = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function readToken(token) {
  if (typeof token !== 'string') return null;
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra) return null;
  const expected = createHmac('sha256', secret).update(payload).digest();
  let supplied;
  try { supplied = Buffer.from(signature, 'base64url'); } catch { return null; }
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
  try {
    const user = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!user.sub || !user.exp || user.exp <= Math.floor(Date.now() / 1000)) return null;
    return user;
  } catch { return null; }
}

function hashOtp(email, code) {
  return createHmac('sha256', secret).update(`otp:${String(email).toLowerCase()}:${String(code)}`).digest('hex');
}

function verifyOtpHash(email, code, savedHex) {
  if (typeof savedHex !== 'string' || savedHex.length !== 64) return false;
  const expected = Buffer.from(savedHex, 'hex');
  const actual = Buffer.from(hashOtp(email, code), 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

module.exports = { hashPassword, verifyPassword, signToken, readToken, hashOtp, verifyOtpHash };
