/**
 * Per-user study data store.
 * Postgres (Neon/Render) when DATABASE_URL is set, otherwise a local JSON file.
 * Every query is scoped by owner_key so one user can never see another's data.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const FILE = path.join(DATA_DIR, 'store.json');
const DATABASE_URL = (process.env.DATABASE_URL || '').trim();
const pool = DATABASE_URL ? new Pool({ connectionString: DATABASE_URL, max: 4, idleTimeoutMillis: 20000 }) : null;
if (pool) pool.on('error', (err) => console.error('[reviewer] Neon pool error:', err.code || err.message));

const TABLES = ['rv_subjects', 'rv_pdfs', 'rv_reviewers', 'rv_topics', 'rv_cards', 'rv_quizzes', 'rv_questions', 'rv_attempts', 'rv_answers', 'rv_bookmarks', 'rv_activity', 'rv_meta', 'rv_jobs',
  'rv_exams', 'rv_exam_questions', 'rv_exam_attempts', 'rv_exam_answers', 'rv_exam_flags',
  'rv_contacts', 'rv_message_requests', 'rv_conversations', 'rv_messages'];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

let ready = null;
async function ensureStore() {
  if (!ready) {
    ready = (async () => {
      if (!pool) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        if (!fs.existsSync(FILE)) fs.writeFileSync(FILE, JSON.stringify(Object.fromEntries(TABLES.map((t) => [t, []]))));
        return;
      }
      const statements = [
        `CREATE TABLE IF NOT EXISTS rv_subjects (id text PRIMARY KEY, owner_key text NOT NULL, name text NOT NULL, description text DEFAULT '', color text DEFAULT '#0f766e', icon text DEFAULT 'book', created bigint NOT NULL, updated bigint NOT NULL)`,
        `CREATE INDEX IF NOT EXISTS rv_subjects_owner ON rv_subjects(owner_key)`,
        `CREATE TABLE IF NOT EXISTS rv_pdfs (id text PRIMARY KEY, owner_key text NOT NULL, subject_id text, name text NOT NULL, uri text NOT NULL, file_name text NOT NULL, size_bytes bigint NOT NULL, created bigint NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS rv_reviewers (id text PRIMARY KEY, owner_key text NOT NULL, subject_id text NOT NULL, title text NOT NULL, mode text NOT NULL, source_name text DEFAULT '', summary text DEFAULT '', created bigint NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS rv_topics (id text PRIMARY KEY, owner_key text NOT NULL, reviewer_id text NOT NULL, heading text NOT NULL, content text NOT NULL, terms_json text DEFAULT '[]', points_json text DEFAULT '[]', formulas_json text DEFAULT '[]', examples_json text DEFAULT '[]', position int NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS rv_cards (id text PRIMARY KEY, owner_key text NOT NULL, subject_id text NOT NULL, front text NOT NULL, back text NOT NULL, explanation text DEFAULT '', known int DEFAULT 0, created bigint NOT NULL, updated bigint NOT NULL)`,
        `CREATE INDEX IF NOT EXISTS rv_cards_owner ON rv_cards(owner_key, subject_id)`,
        `CREATE TABLE IF NOT EXISTS rv_quizzes (id text PRIMARY KEY, owner_key text NOT NULL, subject_id text NOT NULL, title text NOT NULL, source_name text DEFAULT '', question_count int NOT NULL, created bigint NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS rv_questions (id text PRIMARY KEY, owner_key text NOT NULL, quiz_id text NOT NULL, type text NOT NULL, question text NOT NULL, options_json text DEFAULT '[]', answer text NOT NULL, explanation text DEFAULT '', position int NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS rv_attempts (id text PRIMARY KEY, owner_key text NOT NULL, quiz_id text NOT NULL, subject_id text NOT NULL, score int NOT NULL, total int NOT NULL, correct int NOT NULL, seconds int NOT NULL, created bigint NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS rv_answers (id text PRIMARY KEY, owner_key text NOT NULL, attempt_id text NOT NULL, question_id text NOT NULL, given text NOT NULL, correct int NOT NULL, created bigint NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS rv_bookmarks (owner_key text NOT NULL, item_type text NOT NULL, item_id text NOT NULL, created bigint NOT NULL, PRIMARY KEY(owner_key,item_type,item_id))`,
        `CREATE TABLE IF NOT EXISTS rv_activity (id text PRIMARY KEY, owner_key text NOT NULL, kind text NOT NULL, text text NOT NULL, created bigint NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS rv_meta (owner_key text NOT NULL, k text NOT NULL, v text NOT NULL, PRIMARY KEY(owner_key,k))`,
        `CREATE TABLE IF NOT EXISTS rv_jobs (id text PRIMARY KEY, owner_key text NOT NULL, type text NOT NULL, status text NOT NULL, progress int NOT NULL, result_json text, error text, created bigint NOT NULL, updated bigint NOT NULL)`,
        `ALTER TABLE rv_questions ADD COLUMN IF NOT EXISTS accepted_answers_json text DEFAULT '[]'`,
        `CREATE TABLE IF NOT EXISTS rv_exams (id text PRIMARY KEY, owner_key text NOT NULL, title text NOT NULL, subject_ids_json text DEFAULT '[]', question_count int NOT NULL, types_json text DEFAULT '[]', difficulty text DEFAULT 'mixed', duration_minutes int DEFAULT 0, created bigint NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS rv_exam_questions (id text PRIMARY KEY, owner_key text NOT NULL, exam_id text NOT NULL, subject_id text NOT NULL, type text NOT NULL, question text NOT NULL, options_json text DEFAULT '[]', answer text NOT NULL, accepted_answers_json text DEFAULT '[]', explanation text DEFAULT '', position int NOT NULL)`,
        `CREATE INDEX IF NOT EXISTS rv_exam_q_exam ON rv_exam_questions(exam_id)`,
        `CREATE TABLE IF NOT EXISTS rv_exam_attempts (id text PRIMARY KEY, owner_key text NOT NULL, exam_id text NOT NULL, deadline bigint NOT NULL, score int DEFAULT 0, total int NOT NULL, correct int DEFAULT 0, incorrect int DEFAULT 0, unanswered int DEFAULT 0, seconds int DEFAULT 0, status text DEFAULT 'active', submitted_at bigint, auto int DEFAULT 0, created bigint NOT NULL)`,
        `ALTER TABLE rv_exam_attempts ADD COLUMN IF NOT EXISTS auto int DEFAULT 0`,
        `CREATE TABLE IF NOT EXISTS rv_exam_answers (id text PRIMARY KEY, owner_key text NOT NULL, attempt_id text NOT NULL, question_id text NOT NULL, given text DEFAULT '', correct int DEFAULT 0, created bigint NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS rv_exam_flags (id text PRIMARY KEY, owner_key text NOT NULL, attempt_id text NOT NULL, question_id text NOT NULL, created bigint NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS rv_contacts (owner_key text NOT NULL, contact_key text NOT NULL, contact_name text DEFAULT '', created bigint NOT NULL, PRIMARY KEY(owner_key,contact_key))`,
        `CREATE TABLE IF NOT EXISTS rv_message_requests (id text PRIMARY KEY, owner_key text NOT NULL, from_key text NOT NULL, to_key text NOT NULL, status text DEFAULT 'pending', created bigint NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS rv_conversations (id text PRIMARY KEY, owner_key text NOT NULL, peer_key text NOT NULL, peer_name text DEFAULT '', thread_id text DEFAULT '', last_message text DEFAULT '', last_at bigint NOT NULL, unread int DEFAULT 0, created bigint NOT NULL)`,
        `ALTER TABLE rv_conversations ADD COLUMN IF NOT EXISTS thread_id text DEFAULT ''`,
        `CREATE INDEX IF NOT EXISTS rv_conv_owner ON rv_conversations(owner_key)`,
        `CREATE TABLE IF NOT EXISTS rv_messages (id text PRIMARY KEY, owner_key text NOT NULL, conversation_id text NOT NULL, sender_key text NOT NULL, receiver_key text NOT NULL, text text NOT NULL, read int DEFAULT 0, created bigint NOT NULL)`,
        `CREATE INDEX IF NOT EXISTS rv_msg_conv ON rv_messages(conversation_id)`,
      ];
      for (const sql of statements) await pool.query(sql);
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

function readFile() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); }
  catch (e) { return Object.fromEntries(TABLES.map((t) => [t, []])); }
}
function writeFile(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data), { mode: 0o600 });
  fs.renameSync(tmp, FILE);
}
function decode(row) {
  if (!row) return null;
  const out = { ...row };
  for (const [k, v] of Object.entries(out)) {
    if (k.endsWith('_json') && typeof v === 'string') {
      try { out[k] = JSON.parse(v); } catch (e) { out[k] = []; }
    }
  }
  return out;
}
function encode(row) {
  const out = { ...row };
  for (const [k, v] of Object.entries(out)) if (k.endsWith('_json') && typeof v !== 'string') out[k] = JSON.stringify(v);
  return out;
}
function checkTable(table) { if (!TABLES.includes(table)) throw new Error('Invalid table'); }

export async function insert(table, row) {
  checkTable(table); await ensureStore();
  const r = encode(row);
  if (!pool) { const d = readFile(); d[table].push(r); writeFile(d); return decode(r); }
  const keys = Object.keys(r);
  await pool.query(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map((_, i) => '$' + (i + 1)).join(',')})`, keys.map((k) => r[k]));
  return decode(r);
}
export async function update(table, id, owner, patch) {
  checkTable(table); await ensureStore();
  const p = encode(patch);
  if (!pool) {
    const d = readFile(); const row = d[table].find((x) => x.id === id && x.owner_key === owner);
    if (!row) return null; Object.assign(row, p); writeFile(d); return decode(row);
  }
  const keys = Object.keys(p);
  const res = await pool.query(`UPDATE ${table} SET ${keys.map((k, i) => k + '=$' + (i + 1)).join(',')} WHERE id=$${keys.length + 1} AND owner_key=$${keys.length + 2}`, [...keys.map((k) => p[k]), id, owner]);
  return res.rowCount ? decode((await get(table, id, owner))) : null;
}
export async function get(table, id, owner) {
  checkTable(table); await ensureStore();
  if (!pool) return decode(readFile()[table].find((x) => x.id === id && x.owner_key === owner));
  const res = await pool.query(`SELECT * FROM ${table} WHERE id=$1 AND owner_key=$2`, [id, owner]);
  return decode(res.rows[0]);
}
export async function list(table, owner) {
  checkTable(table); await ensureStore();
  if (!pool) return readFile()[table].filter((x) => x.owner_key === owner).map(decode);
  const ordered = new Set(['rv_subjects', 'rv_pdfs', 'rv_reviewers', 'rv_cards', 'rv_quizzes', 'rv_attempts', 'rv_answers', 'rv_activity', 'rv_jobs']);
  const order = ordered.has(table) ? ' ORDER BY created DESC NULLS LAST' : '';
  const res = await pool.query(`SELECT * FROM ${table} WHERE owner_key=$1${order}`, [owner]);
  return res.rows.map(decode);
}
/** Internal use only: caller must verify ownership before using this. */
export async function listAny(table, field, value) {
  checkTable(table); await ensureStore();
  if (!pool) return readFile()[table].filter((x) => x[field] === value).map(decode);
  const ordered = new Set(['rv_subjects', 'rv_pdfs', 'rv_reviewers', 'rv_cards', 'rv_quizzes', 'rv_attempts', 'rv_answers', 'rv_activity', 'rv_jobs', 'rv_exams', 'rv_exam_attempts', 'rv_exam_answers', 'rv_exam_flags', 'rv_contacts', 'rv_message_requests', 'rv_conversations', 'rv_messages']);
  const order = ordered.has(table) ? ' ORDER BY created DESC NULLS LAST' : ' ORDER BY position ASC NULLS LAST';
  const res = await pool.query(`SELECT * FROM ${table} WHERE ${field}=$1${order}`, [value]);
  return res.rows.map(decode);
}
export async function remove(table, id, owner) {
  checkTable(table); await ensureStore();
  if (!pool) { const d = readFile(); d[table] = d[table].filter((x) => !(x.id === id && x.owner_key === owner)); writeFile(d); return true; }
  const res = await pool.query(`DELETE FROM ${table} WHERE id=$1 AND owner_key=$2`, [id, owner]);
  return res.rowCount > 0;
}
export async function removeWhere(table, owner, field, value) {
  checkTable(table); await ensureStore();
  if (!pool) { const d = readFile(); d[table] = d[table].filter((x) => !(x.owner_key === owner && x[field] === value)); writeFile(d); return true; }
  await pool.query(`DELETE FROM ${table} WHERE owner_key=$1 AND ${field}=$2`, [owner, value]);
  return true;
}
export async function metaGet(owner, k) {
  await ensureStore();
  if (!pool) return readFile().rv_meta.find((x) => x.owner_key === owner && x.k === k)?.v || '';
  const res = await pool.query('SELECT v FROM rv_meta WHERE owner_key=$1 AND k=$2', [owner, k]);
  return res.rows[0]?.v || '';
}
export async function metaSet(owner, k, v) {
  await ensureStore();
  if (!pool) {
    const d = readFile(); const row = d.rv_meta.find((x) => x.owner_key === owner && x.k === k);
    if (row) row.v = v; else d.rv_meta.push({ owner_key: owner, k, v }); writeFile(d); return;
  }
  await pool.query('INSERT INTO rv_meta (owner_key,k,v) VALUES ($1,$2,$3) ON CONFLICT (owner_key,k) DO UPDATE SET v=$3', [owner, k, v]);
}
export async function bookmark(owner, type, id, on) {
  await ensureStore();
  if (!pool) {
    const d = readFile();
    d.rv_bookmarks = d.rv_bookmarks.filter((x) => !(x.owner_key === owner && x.item_type === type && x.item_id === id));
    if (on) d.rv_bookmarks.push({ owner_key: owner, item_type: type, item_id: id, created: Date.now() });
    writeFile(d); return;
  }
  await pool.query('DELETE FROM rv_bookmarks WHERE owner_key=$1 AND item_type=$2 AND item_id=$3', [owner, type, id]);
  if (on) await pool.query('INSERT INTO rv_bookmarks (owner_key,item_type,item_id,created) VALUES ($1,$2,$3,$4)', [owner, type, id, Date.now()]);
}

const COLORS = ['#0f766e', '#2563eb', '#7c3aed', '#db2777', '#ea580c', '#0891b2', '#65a30d'];
function builtinData() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'data.js'), 'utf8');
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(src + ';globalThis.__data={S,C,M};', ctx);
  return ctx.__data;
}

export async function ensureSeed(owner) {
  await ensureStore();
  if (await metaGet(owner, 'seeded')) return;
  const { S, C, M } = builtinData();
  const now = Date.now();
  for (const [key, name] of Object.entries(S)) {
    const sid = `${owner}_b_${key}`;
    await insert('rv_subjects', { id: sid, owner_key: owner, name, description: 'Built-in reviewer from your original study materials', color: COLORS[Object.keys(S).indexOf(key) % COLORS.length], icon: 'book', created: now, updated: now });
    for (const line of C.filter((l) => l[0] === key)) {
      await insert('rv_cards', { id: uid(), owner_key: owner, subject_id: sid, front: line[1], back: line[2], explanation: '', known: 0, created: now, updated: now });
    }
    const qs = M.filter((m) => m.s === key);
    if (qs.length) {
      const qid = uid();
      await insert('rv_quizzes', { id: qid, owner_key: owner, subject_id: sid, title: `Built-in ${name} questions`, source_name: 'Original reviewer', question_count: qs.length, created: now });
      for (const q of qs) {
        await insert('rv_questions', { id: uid(), owner_key: owner, quiz_id: qid, type: 'multiple_choice', question: q.q, options_json: q.o, answer: q.o[q.i], explanation: q.e || '', position: 0 });
      }
    }
  }
  await insert('rv_activity', { id: uid(), owner_key: owner, kind: 'welcome', text: 'Your reviewer library is ready', created: now });
  await metaSet(owner, 'seeded', '1');
}

export async function activity(owner, kind, text) {
  return insert('rv_activity', { id: uid(), owner_key: owner, kind, text, created: Date.now() });
}

export async function stats(owner) {
  await ensureStore();
  const [subjects, cards, quizzes, reviewers, attempts, pdfs, bookmarks, activityRows] = await Promise.all([
    list('rv_subjects', owner), list('rv_cards', owner), list('rv_quizzes', owner), list('rv_reviewers', owner),
    list('rv_attempts', owner), list('rv_pdfs', owner), list('rv_bookmarks', owner), list('rv_activity', owner),
  ]);
  const avg = attempts.length ? Math.round(attempts.reduce((s, a) => s + (a.total ? a.score / a.total * 100 : 0), 0) / attempts.length) : 0;
  const perSubject = subjects.map((s) => ({
    id: s.id, name: s.name, color: s.color,
    cards: cards.filter((c) => c.subject_id === s.id).length,
    known: cards.filter((c) => c.subject_id === s.id && c.known).length,
    reviewers: reviewers.filter((r) => r.subject_id === s.id).length,
    quizzes: quizzes.filter((q) => q.subject_id === s.id).length,
    attempts: attempts.filter((a) => a.subject_id === s.id).length,
  }));
  return {
    subjects: subjects.length, cards: cards.length, known: cards.filter((c) => c.known).length,
    review: cards.filter((c) => !c.known).length, reviewers: reviewers.length, quizzes: quizzes.length,
    attempts: attempts.length, averageScore: avg, pdfs: pdfs.length, bookmarks: bookmarks.length,
    studyMinutes: Math.round(attempts.reduce((s, a) => s + (a.seconds || 0), 0) / 60),
    perSubject,
    recentActivity: activityRows.slice(0, 12),
  };
}
