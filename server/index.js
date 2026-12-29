const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const { randomInt } = require('node:crypto');
const pool = require('./db');
const { hashPassword, verifyPassword, signToken, readToken, hashOtp, verifyOtpHash } = require('./auth');

const port = Number(process.env.PORT || process.env.API_PORT || 4100);
const tlsPort = Number(process.env.TLS_API_PORT || 4443);
const allowedOrigin = process.env.CORS_ORIGIN || '*';

function send(res, status, value) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(value));
}
function setCors(req, res) {
  const origin = req.headers.origin || '';
  const allow = !origin || allowedOrigin === '*' || origin === allowedOrigin;
  if (allow && (origin || allowedOrigin === '*')) {
    res.setHeader('access-control-allow-origin', allowedOrigin === '*' ? '*' : origin);
  }
  res.setHeader('vary', 'Origin');
  res.setHeader('access-control-allow-methods', 'GET,POST,PUT,OPTIONS');
  res.setHeader('access-control-allow-headers', 'content-type,authorization');
  return allow;
}
async function body(req) {
  let value = ''; for await (const chunk of req) { value += chunk; if (value.length > 20_000) throw Object.assign(new Error('Request is too large.'), { status: 413 }); }
  try { return value ? JSON.parse(value) : {}; } catch { throw Object.assign(new Error('Request body must be valid JSON.'), { status: 400 }); }
}
function publicUser(row) {
  return {
    id: String(row.id),
    name: row.name,
    email: row.email ?? null,
    phone: row.phone ?? null,
    role: row.role,
    age: row.age ?? null,
    profileCompleted: Boolean(row.profile_completed),
    notificationsEnabled: row.notifications_enabled === undefined ? null : row.notifications_enabled,
  };
}
const USER_COLS = 'id, name, email, phone, role, age, profile_completed, notifications_enabled';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_CC = (process.env.DEFAULT_COUNTRY_CODE || '+91').trim();
const TWILIO_SID = (process.env.TWILIO_ACCOUNT_SID || '').trim();
const TWILIO_TOKEN = (process.env.TWILIO_AUTH_TOKEN || '').trim();
const TWILIO_FROM = (process.env.TWILIO_FROM_NUMBER || '').trim();
const TWILIO_VERIFY_SID = (process.env.TWILIO_VERIFY_SERVICE_SID || '').trim();
const HAS_TWILIO_VERIFY = Boolean(TWILIO_SID && TWILIO_TOKEN && TWILIO_VERIFY_SID);
const HAS_TWILIO_SMS = Boolean(TWILIO_SID && TWILIO_TOKEN && TWILIO_FROM);
const OTP_MODE = HAS_TWILIO_VERIFY ? 'Twilio Verify' : HAS_TWILIO_SMS ? 'Twilio SMS' : 'dev console mode';

function normalizePhone(raw) {
  const str = String(raw || '').trim();
  const hasPlus = str.startsWith('+');
  const digits = str.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) return null;
  if (hasPlus) return `+${digits}`;
  if (digits.length === 10) return `${DEFAULT_CC}${digits}`;
  return `+${digits}`;
}

async function twilioVerifyPost(subpath, params) {
  const auth = Buffer.from(`${TWILIO_SID}:${TWILIO_TOKEN}`).toString('base64');
  const response = await fetch(`https://verify.twilio.com/v2/Services/${encodeURIComponent(TWILIO_VERIFY_SID)}/${subpath}`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(params).toString(),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error(`[Twilio Verify error] path=${subpath} status=${response.status} code=${data.code || 'unknown'} message=${data.message || 'failed'}`);
    if (data.code === 21608 || data.code === 572002) {
      throw Object.assign(new Error('This number isn’t verified in your Twilio trial account yet.'), { status: 400 });
    }
    if (data.code === 60200) {
      throw Object.assign(new Error('Enter a valid phone number.'), { status: 400 });
    }
    if (data.code === 60202 || data.code === 60203 || data.code === 60212) {
      throw Object.assign(new Error('Too many attempts. Please wait a moment and request a new code.'), { status: 429 });
    }
    if (data.code === 20404) {
      throw Object.assign(new Error('That code expired. Request a new one.'), { status: 400 });
    }
    throw Object.assign(new Error(data.message || 'Could not process verification code. Please try again.'), { status: 502 });
  }
  return data;
}

async function sendTwilioSms(to, text) {
  const auth = Buffer.from(`${TWILIO_SID}:${TWILIO_TOKEN}`).toString('base64');
  const payload = new URLSearchParams({ To: to, From: TWILIO_FROM, Body: text });
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(TWILIO_SID)}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: payload.toString(),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error(`[Twilio SMS error] status=${response.status} code=${data.code || 'unknown'} message=${data.message || 'failed'}`);
    if (data.code === 21608) {
      throw Object.assign(new Error('This number isn’t verified in your Twilio trial account yet.'), { status: 400 });
    }
    throw Object.assign(new Error(data.message || 'Could not send SMS code. Please try again.'), { status: 502 });
  }
  return data;
}
function tokenUser(req) {
  const match = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || '');
  return match ? readToken(match[1]) : null;
}
async function requireUser(req, res) {
  const token = tokenUser(req);
  if (!token) { send(res, 401, { error: 'Please sign in again.' }); return null; }
  const result = await pool.query(`SELECT ${USER_COLS} FROM users WHERE id = $1`, [token.sub]);
  if (!result.rowCount) { send(res, 401, { error: 'Please sign in again.' }); return null; }
  return result.rows[0];
}
function snagRow(row) {
  const createdAt = new Date(row.created_at);
  const today = new Date();
  const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
  const date = createdAt.toDateString() === today.toDateString() ? 'Today' : createdAt.toDateString() === yesterday.toDateString() ? 'Yesterday' : createdAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return { id: Number(row.id), task: row.task, blocker: row.blocker, minutes: row.minutes, category: row.category, project: row.project, date, createdAt: createdAt.toISOString(), userName: row.user_name, userEmail: row.user_email, userPhone: row.user_phone };
}
async function route(req, res) {
  const originAllowed = setCors(req, res);
  if (req.method === 'OPTIONS') { res.writeHead(originAllowed ? 204 : 403); res.end(); return; }
  if (!originAllowed) { send(res, 403, { error: 'Origin is not allowed.' }); return; }
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (req.method === 'GET' && url.pathname === '/api/health') {
      await pool.query('SELECT 1'); send(res, 200, { ok: true }); return;
    }
    if (req.method === 'POST' && url.pathname === '/api/auth/otp/request') {
      const input = await body(req);
      const phone = normalizePhone(input.phone);
      if (!phone) {
        send(res, 400, { error: 'Enter a valid phone number (10–15 digits).' }); return;
      }
      if (HAS_TWILIO_VERIFY) {
        await twilioVerifyPost('Verifications', { To: phone, Channel: 'sms' });
        console.log(`[SNAG OTP] Verification SMS sent via Twilio Verify to ${phone}`);
        send(res, 200, { ok: true, phone, expiresIn: 600, smsSent: true });
        return;
      }
      const code = String(randomInt(100000, 1000000));
      const codeHash = hashOtp(phone, code);
      await pool.query('UPDATE otp_codes SET consumed_at = NOW() WHERE phone = $1 AND consumed_at IS NULL', [phone]);
      const inserted = await pool.query(
        `INSERT INTO otp_codes(phone, code_hash, expires_at) VALUES($1, $2, NOW() + INTERVAL '10 minutes') RETURNING id`,
        [phone, codeHash],
      );
      if (HAS_TWILIO_SMS) {
        try {
          await sendTwilioSms(phone, `Your SNAG verification code is ${code}. It expires in 10 minutes. Do not share this code with anyone.`);
          console.log(`[SNAG OTP] SMS sent via Twilio to ${phone}`);
          send(res, 200, { ok: true, phone, expiresIn: 600, smsSent: true });
          return;
        } catch (error) {
          await pool.query('UPDATE otp_codes SET consumed_at = NOW() WHERE id = $1', [inserted.rows[0].id]);
          throw error;
        }
      }
      console.log(`[SNAG OTP] ${phone} -> ${code}`);
      const isProd = process.env.NODE_ENV === 'production';
      send(res, 200, { ok: true, phone, expiresIn: 600, smsSent: false, ...(isProd ? {} : { devCode: code }) });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/auth/otp/verify') {
      const input = await body(req);
      const phone = normalizePhone(input.phone);
      const code = String(input.code || '').replace(/\D/g, '');
      if (!phone || code.length !== 6) {
        send(res, 400, { error: 'Enter the 6-digit code sent to your phone.' }); return;
      }
      if (HAS_TWILIO_VERIFY) {
        const check = await twilioVerifyPost('VerificationCheck', { To: phone, Code: code });
        if (check.status !== 'approved') {
          send(res, 401, { error: 'That code didn’t match. Try again.' }); return;
        }
      } else {
        const latest = await pool.query(
          `SELECT id, code_hash, attempts, expires_at FROM otp_codes
           WHERE phone = $1 AND consumed_at IS NULL
           ORDER BY created_at DESC LIMIT 1`,
          [phone],
        );
        const otpRow = latest.rows[0];
        if (!otpRow || new Date(otpRow.expires_at).getTime() <= Date.now()) {
          send(res, 400, { error: 'That code expired. Request a new one.' }); return;
        }
        if (otpRow.attempts >= 5) {
          await pool.query('UPDATE otp_codes SET consumed_at = NOW() WHERE id = $1', [otpRow.id]);
          send(res, 429, { error: 'Too many attempts. Request a new code.' }); return;
        }
        if (!verifyOtpHash(phone, code, otpRow.code_hash)) {
          await pool.query('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1', [otpRow.id]);
          send(res, 401, { error: 'That code didn’t match. Try again.' }); return;
        }
        await pool.query('UPDATE otp_codes SET consumed_at = NOW() WHERE id = $1', [otpRow.id]);
      }
      let userRes = await pool.query(`SELECT ${USER_COLS} FROM users WHERE phone = $1`, [phone]);
      let isNew = false;
      if (!userRes.rowCount) {
        isNew = true;
        userRes = await pool.query(
          `INSERT INTO users(name, email, phone, password_hash, profile_completed)
           VALUES($1, NULL, $2, NULL, FALSE)
           RETURNING ${USER_COLS}`,
          ['SNAG user', phone],
        );
      }
      const user = publicUser(userRes.rows[0]);
      send(res, isNew ? 201 : 200, { token: signToken(user), user });
      return;
    }
    if (req.method === 'PUT' && url.pathname === '/api/auth/profile') {
      const current = await requireUser(req, res); if (!current) return;
      const input = await body(req);
      const name = String(input.name || '').trim();
      const age = Number(input.age);
      if (name.length < 1 || name.length > 80) {
        send(res, 400, { error: 'Enter your name (up to 80 characters).' }); return;
      }
      if (!Number.isInteger(age) || age < 13 || age > 120) {
        send(res, 400, { error: 'Enter a valid age between 13 and 120.' }); return;
      }
      const result = await pool.query(
        `UPDATE users SET name = $1, age = $2, profile_completed = TRUE WHERE id = $3 RETURNING ${USER_COLS}`,
        [name, age, current.id],
      );
      send(res, 200, { user: publicUser(result.rows[0]) });
      return;
    }
    if (req.method === 'PUT' && url.pathname === '/api/auth/notifications') {
      const current = await requireUser(req, res); if (!current) return;
      const input = await body(req);
      if (typeof input.enabled !== 'boolean') {
        send(res, 400, { error: 'Provide enabled as true or false.' }); return;
      }
      const result = await pool.query(
        `UPDATE users SET notifications_enabled = $1 WHERE id = $2 RETURNING ${USER_COLS}`,
        [input.enabled, current.id],
      );
      send(res, 200, { user: publicUser(result.rows[0]) });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/auth/register') {
      const input = await body(req);
      const name = String(input.name || '').trim();
      const email = String(input.email || '').trim().toLowerCase();
      const password = String(input.password || '');
      if (name.length < 1 || name.length > 80 || !EMAIL_RE.test(email) || password.length < 10 || password.length > 200) {
        send(res, 400, { error: 'Enter a name, valid email, and password with at least 10 characters.' }); return;
      }
      const passwordHash = await hashPassword(password);
      const result = await pool.query(`INSERT INTO users(name,email,password_hash,profile_completed) VALUES($1,$2,$3,TRUE) RETURNING ${USER_COLS}`, [name,email,passwordHash]).catch(error => { if (error.code === '23505') throw Object.assign(new Error('An account with this email already exists.'), { status: 409 }); throw error; });
      const user = publicUser(result.rows[0]); send(res, 201, { token: signToken(user), user }); return;
    }
    if (req.method === 'POST' && url.pathname === '/api/auth/login') {
      const input = await body(req);
      const email = String(input.email || '').trim().toLowerCase(); const password = String(input.password || '');
      const result = await pool.query(`SELECT ${USER_COLS}, password_hash FROM users WHERE email=$1`, [email]);
      const row = result.rows[0];
      const dummyHash = `scrypt:00000000000000000000000000000000:${'0'.repeat(128)}`;
      const valid = row && row.password_hash ? await verifyPassword(password, row.password_hash) : (await verifyPassword(password, dummyHash), false);
      if (!row || !row.password_hash || !valid) { send(res, 401, { error: row && !row.password_hash ? 'This account uses OTP sign-in. Request a code instead.' : 'Email or password didn’t match.' }); return; }
      const user = publicUser(row); send(res, 200, { token: signToken(user), user }); return;
    }
    if (req.method === 'GET' && url.pathname === '/api/auth/me') {
      const user = await requireUser(req, res); if (user) send(res, 200, { user: publicUser(user) }); return;
    }
    if (req.method === 'GET' && url.pathname === '/api/snags') {
      const user = await requireUser(req, res); if (!user) return;
      const result = await pool.query('SELECT id,task,blocker,minutes,category,project,created_at FROM snags WHERE user_id=$1 ORDER BY created_at DESC', [user.id]);
      send(res, 200, { snags: result.rows.map(snagRow) }); return;
    }
    if (req.method === 'POST' && url.pathname === '/api/snags') {
      const user = await requireUser(req, res); if (!user) return;
      const input = await body(req); const task=String(input.task||'').trim(); const blocker=String(input.blocker||'').trim(); const minutes=Number(input.minutes); const category=String(input.category||'Other').trim(); const project=String(input.project||'').trim();
      if (!task || task.length > 120 || !blocker || blocker.length > 180 || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440 || category.length > 50 || project.length > 80) { send(res,400,{error:'Check the snag details and try again.'}); return; }
      const result=await pool.query('INSERT INTO snags(user_id,task,blocker,minutes,category,project) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,task,blocker,minutes,category,project,created_at',[user.id,task,blocker,minutes,category,project]);
      send(res,201,{snag:snagRow(result.rows[0])}); return;
    }
    const editMatch = /^\/api\/snags\/(\d+)$/.exec(url.pathname);
    if (req.method === 'PUT' && editMatch) {
      const user = await requireUser(req, res); if (!user) return;
      const input=await body(req); const task=String(input.task||'').trim(); const blocker=String(input.blocker||'').trim(); const minutes=Number(input.minutes); const category=String(input.category||'Other').trim(); const project=String(input.project||'').trim();
      if (!task || task.length > 120 || !blocker || blocker.length > 180 || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440 || category.length > 50 || project.length > 80) { send(res,400,{error:'Check the snag details and try again.'}); return; }
      const result=await pool.query('UPDATE snags SET task=$1,blocker=$2,minutes=$3,category=$4,project=$5 WHERE id=$6 AND user_id=$7 RETURNING id,task,blocker,minutes,category,project,created_at',[task,blocker,minutes,category,project,editMatch[1],user.id]);
      if(!result.rowCount){send(res,404,{error:'Snag not found.'});return;} send(res,200,{snag:snagRow(result.rows[0])}); return;
    }
    if (req.method === 'GET' && url.pathname === '/api/admin/summary') {
      const user = await requireUser(req, res); if (!user) return;
      if (user.role !== 'admin') { send(res,403,{error:'Admin access is required.'}); return; }
      const [users,snags,time,recent]=await Promise.all([
        pool.query('SELECT COUNT(*)::int AS count FROM users'),
        pool.query('SELECT COUNT(*)::int AS count FROM snags'),
        pool.query('SELECT COALESCE(SUM(minutes),0)::int AS minutes FROM snags WHERE created_at >= NOW() - INTERVAL \'7 days\''),
        pool.query('SELECT s.id,s.task,s.blocker,s.minutes,s.category,s.project,s.created_at,u.name AS user_name,u.email AS user_email,u.phone AS user_phone FROM snags s JOIN users u ON u.id=s.user_id ORDER BY s.created_at DESC LIMIT 10'),
      ]);
      send(res,200,{users:users.rows[0].count,snags:snags.rows[0].count,minutesThisWeek:time.rows[0].minutes,recent:recent.rows.map(snagRow)}); return;
    }
    send(res,404,{error:'Endpoint not found.'});
  } catch (error) {
    const status = error.status || 500;
    if (status >= 500) console.error(error);
    send(res,status,{error:status===500?'Something went wrong. Check the server log.':error.message});
  }
}

const server = http.createServer((req,res)=>{ route(req,res); });
server.listen(port,'0.0.0.0',()=>console.log(`SNAG API listening on http://localhost:${port} (OTP mode: ${OTP_MODE})`));
const tlsKeyPath = process.env.SNAG_TLS_KEY_PATH || path.join(__dirname,'certs','snag-server.key');
const tlsCertPath = process.env.SNAG_TLS_CERT_PATH || path.join(__dirname,'certs','snag-server.crt');
let tlsServer;
if (fs.existsSync(tlsKeyPath) && fs.existsSync(tlsCertPath)) {
  tlsServer = https.createServer({key:fs.readFileSync(tlsKeyPath),cert:fs.readFileSync(tlsCertPath)},(req,res)=>{ route(req,res); });
  tlsServer.listen(tlsPort,'0.0.0.0',()=>console.log(`SNAG secure API listening on https://localhost:${tlsPort}`));
} else {
  console.warn('SNAG HTTPS is not configured; add server/certs/snag-server.key and snag-server.crt to enable it.');
}
async function stop(){
  await Promise.all([new Promise(resolve=>server.close(resolve)),tlsServer&&new Promise(resolve=>tlsServer.close(resolve))].filter(Boolean));
  await pool.end();process.exit(0);
}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
