/**
 * Minimal, dependency-free-feeling auth for the shared reviewer.
 * - Passwords are hashed with scrypt + a per-user salt (never stored in plain text).
 * - Sessions are HMAC-signed, HttpOnly cookies. The secret lives in .env.
 * - Signup can be restricted with an invite code (SIGNUP_CODE in .env).
 * - Accounts live in Postgres when DATABASE_URL is set (Render + free Neon DB),
 *   otherwise in a local JSON file (Termux). Nothing sensitive is sent to the browser.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const USERS_FILE = path.join(__dirname, 'data', 'users.json');
const COOKIE = 'rv_session';
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const DATABASE_URL = (process.env.DATABASE_URL || '').trim();
const pool = DATABASE_URL ? new Pool({ connectionString: DATABASE_URL, max: 3, idleTimeoutMillis: 20000 }) : null;
if (pool) pool.on('error', (err) => console.error('[reviewer] Neon auth pool error:', err.code || err.message));
let tableReady = null;

const SECRET = (process.env.SESSION_SECRET || '').trim() ||
  (() => { console.warn('[reviewer] SESSION_SECRET missing — sessions reset on restart.'); return crypto.randomBytes(32).toString('hex'); })();
const SIGNUP_CODE = (process.env.SIGNUP_CODE || '').trim();

console.log(`[reviewer] Account storage: ${pool ? 'Postgres' : 'local JSON file'}`);

/* ------------------------------------------------------------ user store */

function loadUsers() {
  try {
    const data = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch (e) { return []; }
}
function saveUsers(users) {
  fs.mkdirSync(path.dirname(USERS_FILE), { recursive: true });
  const tmp = USERS_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(users, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, USERS_FILE);
}
async function ensureTable() {
  if (!pool) return;
  if (!tableReady) {
    tableReady = pool.query(
      'CREATE TABLE IF NOT EXISTS reviewer_users (username text PRIMARY KEY, username_key text UNIQUE NOT NULL, password_hash text NOT NULL, created bigint NOT NULL)'
    ).then(() => true).catch((e) => { tableReady = null; throw e; });
  }
  return tableReady;
}
async function findUser(username) {
  const key = username.toLowerCase();
  if (pool) {
    await ensureTable();
    const res = await pool.query('SELECT username, password_hash FROM reviewer_users WHERE username_key = $1', [key]);
    const row = res.rows[0];
    return row ? { username: row.username, passwordHash: row.password_hash } : null;
  }
  return loadUsers().find((u) => u.username.toLowerCase() === key) || null;
}
async function createUser(username, passwordHash) {
  if (pool) {
    await ensureTable();
    await pool.query(
      'INSERT INTO reviewer_users (username, username_key, password_hash, created) VALUES ($1, $2, $3, $4)',
      [username, username.toLowerCase(), passwordHash, Date.now()]
    );
    return;
  }
  const users = loadUsers();
  users.push({ username, passwordHash, created: Date.now() });
  saveUsers(users);
}
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return salt + ':' + crypto.scryptSync(password, salt, 64).toString('hex');
}
function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

async function updatePasswordHash(username, passwordHash) {
  const key = username.toLowerCase();
  if (pool) {
    await ensureTable();
    await pool.query('UPDATE reviewer_users SET password_hash=$1 WHERE username_key=$2', [passwordHash, key]);
    return;
  }
  const users = loadUsers();
  const user = users.find((u) => u.username.toLowerCase() === key);
  if (!user) throw new Error('User not found');
  user.passwordHash = passwordHash;
  saveUsers(users);
}

/* ------------------------------------------------------------ public lookup */

export async function searchUsers(query, exclude) {
  const q = String(query || '').toLowerCase().trim().slice(0, 40);
  const skip = String(exclude || '').toLowerCase();
  const pattern = q ? `%${q}%` : '%';
  let rows;
  if (pool) {
    await ensureTable();
    const res = await pool.query(
      'SELECT username, created FROM reviewer_users WHERE username_key <> $1 AND (username_key LIKE $2 OR lower(username) LIKE $2) ORDER BY created DESC LIMIT 20',
      [skip, pattern]
    );
    rows = res.rows;
  } else {
    rows = loadUsers().filter((u) => u.username.toLowerCase() !== skip && u.username.toLowerCase().includes(q)).slice(0, 20);
  }
  const { metaGet } = await import('./store.js');
  return Promise.all(rows.map(async (u) => ({
    username: u.username,
    created: u.created || 0,
    displayName: (await metaGet(u.username.toLowerCase(), 'displayName')) || u.username,
  })));
}
export async function getUserPublic(username) {
  const user = await findUser(username);
  if (!user) return null;
  const { metaGet } = await import('./store.js');
  return { username: user.username, displayName: (await metaGet(user.username.toLowerCase(), 'displayName')) || user.username };
}

/* -------------------------------------------------------------- sessions */

function parseCookie(header, name) {
  if (!header) return '';
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return rest.join('=');
  }
  return '';
}
function signSession(username) {
  const payload = Buffer.from(JSON.stringify({ u: username, e: Date.now() + SESSION_MS })).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  return payload + '.' + sig;
}
function verifySession(token) {
  if (typeof token !== 'string' || !token.includes('.')) return '';
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig || ''), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return '';
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.u || typeof data.e !== 'number' || data.e < Date.now()) return '';
    return String(data.u);
  } catch (e) { return ''; }
}
function setSessionCookie(req, res, token) {
  const forwarded = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const secure = req.secure || forwarded === 'https';
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure, maxAge: SESSION_MS, path: '/' });
}
function currentUser(req) {
  return verifySession(parseCookie(req.headers.cookie, COOKIE));
}

export function requireAuth(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Please sign in again.' } });
  req.user = user;
  return next();
}

/* --------------------------------------------------------------- routes */

function validCredentials(body) {
  if (!body || typeof body !== 'object') return null;
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!/^[A-Za-z0-9_.-]{3,24}$/.test(username)) return null;
  if (password.length < 8 || password.length > 200) return null;
  return { username, password };
}

export function registerAuthRoutes(app, rateLimit) {
  app.get('/api/auth/me', (req, res) => {
    const user = currentUser(req);
    res.json({ authenticated: !!user, username: user || '', signupRequiresCode: !!SIGNUP_CODE });
  });

  app.post('/api/auth/signup', rateLimit, async (req, res) => {
    const creds = validCredentials(req.body);
    if (!creds) return res.status(400).json({ error: { code: 'INVALID_REQUEST', message: 'Username must be 3–24 letters/numbers and password at least 8 characters.' } });
    if (SIGNUP_CODE && String(req.body.code || '').trim() !== SIGNUP_CODE) {
      return res.status(403).json({ error: { code: 'BAD_CODE', message: 'That invite code is not correct. Ask the app owner for the code.' } });
    }
    try {
      if (await findUser(creds.username)) {
        return res.status(409).json({ error: { code: 'USER_EXISTS', message: 'That username is already taken. Choose another.' } });
      }
      await createUser(creds.username, hashPassword(creds.password));
    } catch (e) {
      if (e?.code === '23505') {
        return res.status(409).json({ error: { code: 'USER_EXISTS', message: 'That username is already taken. Choose another.' } });
      }
      console.error('[reviewer] Could not create user:', e.message);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Could not create the account. Try again.' } });
    }
    setSessionCookie(req, res, signSession(creds.username));
    return res.json({ ok: true, username: creds.username });
  });

  app.post('/api/auth/login', rateLimit, async (req, res) => {
    const creds = validCredentials(req.body);
    if (!creds) return res.status(400).json({ error: { code: 'INVALID_REQUEST', message: 'Enter a valid username and password.' } });
    try {
      const user = await findUser(creds.username);
      if (!user || !verifyPassword(creds.password, user.passwordHash)) {
        return res.status(401).json({ error: { code: 'BAD_CREDENTIALS', message: 'Wrong username or password.' } });
      }
      setSessionCookie(req, res, signSession(user.username));
      return res.json({ ok: true, username: user.username });
    } catch (e) {
      console.error('[reviewer] Login failed:', e.message);
      return res.status(503).json({ error: { code: 'DB_ERROR', message: 'Accounts are temporarily unavailable. Try again shortly.' } });
    }
  });

  app.post('/api/auth/password', requireAuth, async (req, res) => {
    const current = typeof req.body?.current === 'string' ? req.body.current : '';
    const next = typeof req.body?.next === 'string' ? req.body.next : '';
    if (next.length < 8 || next.length > 200) return res.status(400).json({ error: { code: 'INVALID_REQUEST', message: 'New password must be at least 8 characters.' } });
    try {
      const user = await findUser(req.user);
      if (!user || !verifyPassword(current, user.passwordHash)) return res.status(401).json({ error: { code: 'BAD_CREDENTIALS', message: 'Current password is incorrect.' } });
      await updatePasswordHash(req.user, hashPassword(next));
      res.json({ ok: true });
    } catch (e) {
      console.error('[reviewer] Password change failed:', e.message);
      res.status(503).json({ error: { code: 'DB_ERROR', message: 'Could not change the password right now.' } });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    res.clearCookie(COOKIE, { path: '/' });
    res.json({ ok: true });
  });
}
