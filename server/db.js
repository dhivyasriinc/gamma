import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'

const require = createRequire(import.meta.url)

const ROOT = process.cwd()
const SERVERLESS = Boolean(process.env.VERCEL)

/**
 * Local development keeps everything under `.data`. Serverless platforms have a
 * read-only project directory, so if no hosted database is configured we fall
 * back to the writable (but ephemeral) temp dir just to keep the API bootable.
 */
export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(ROOT, process.env.DATA_DIR)
  : SERVERLESS
    ? path.join(os.tmpdir(), 'gamma')
    : path.join(ROOT, '.data')
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads')

/**
 * When TURSO_DATABASE_URL is present we run against hosted libSQL (Turso)
 * so the app survives on serverless platforms with no persistent disk.
 * Otherwise we keep using the local, built-in SQLite driver for development.
 */
const TURSO_URL = String(process.env.TURSO_DATABASE_URL || '').trim()
export const usingRemoteDb = Boolean(TURSO_URL)

if (SERVERLESS && !usingRemoteDb) {
  console.warn(
    '[gamma] TURSO_DATABASE_URL is not set — using ephemeral SQLite in the temp dir. ' +
      'Data will not persist between function invocations.',
  )
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    created_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title      TEXT NOT NULL,
    notes      TEXT NOT NULL DEFAULT '',
    date       TEXT NOT NULL,
    time       TEXT,
    color      TEXT NOT NULL DEFAULT 'slate',
    priority   TEXT NOT NULL DEFAULT 'normal',
    done       INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_tasks_user_date ON tasks(user_id, date);

  CREATE TABLE IF NOT EXISTS highlights (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date       TEXT NOT NULL,
    color      TEXT NOT NULL,
    label      TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    UNIQUE(user_id, date)
  );

  CREATE TABLE IF NOT EXISTS done_items (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text       TEXT NOT NULL,
    date       TEXT NOT NULL,
    source_id  TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_done_user_date ON done_items(user_id, date);

  CREATE TABLE IF NOT EXISTS events (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title      TEXT NOT NULL,
    org        TEXT NOT NULL DEFAULT '',
    date       TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'applied',
    notes      TEXT NOT NULL DEFAULT '',
    color      TEXT NOT NULL DEFAULT 'violet',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_events_user_date ON events(user_id, date);

  CREATE TABLE IF NOT EXISTS notes (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title      TEXT NOT NULL DEFAULT '',
    body       TEXT NOT NULL DEFAULT '',
    color      TEXT NOT NULL DEFAULT 'amber',
    pinned     INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS pdfs (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    size        INTEGER NOT NULL,
    mime        TEXT NOT NULL DEFAULT 'application/pdf',
    stored_name TEXT NOT NULL,
    iv          TEXT NOT NULL,
    tag         TEXT NOT NULL,
    scope       TEXT NOT NULL DEFAULT 'vault',
    owner_id    TEXT,
    created_at  TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_pdfs_user ON pdfs(user_id);

  CREATE TABLE IF NOT EXISTS pdf_shares (
    token      TEXT PRIMARY KEY,
    pdf_id     TEXT NOT NULL REFERENCES pdfs(id) ON DELETE CASCADE,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS credentials (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label      TEXT NOT NULL,
    blob       TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS vaults (
    user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    salt       TEXT NOT NULL,
    verifier   TEXT NOT NULL,
    iterations INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS chat_messages (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role       TEXT NOT NULL,
    content    TEXT NOT NULL,
    action     TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_chat_user ON chat_messages(user_id, created_at);

  CREATE TABLE IF NOT EXISTS settings (
    user_id           TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    auto_lock_minutes INTEGER NOT NULL DEFAULT 5,
    share_expiry_days INTEGER NOT NULL DEFAULT 7,
    created_at        TEXT NOT NULL
  );
`

let localDb = null
let remoteClient = null
let ready = null

function initLocal() {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  fs.mkdirSync(UPLOADS_DIR, { recursive: true })
  const { DatabaseSync } = require('node:sqlite')
  localDb = new DatabaseSync(path.join(DATA_DIR, 'gamma.db'))
  localDb.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    ${SCHEMA}
  `)
}

async function initRemote() {
  const { createClient } = await import('@libsql/client')
  remoteClient = createClient({
    url: TURSO_URL,
    authToken: process.env.TURSO_AUTH_TOKEN || undefined,
  })
  await remoteClient.executeMultiple(SCHEMA)
}

/** Resolves once the schema exists and the driver is ready. */
export function initDb() {
  if (!ready) ready = usingRemoteDb ? initRemote() : Promise.resolve(initLocal())
  return ready
}

// Kick off initialisation eagerly; every query awaits it anyway.
initDb().catch((error) => {
  console.error('[gamma] database initialisation failed:', error)
})

const normalise = (value) => (value === undefined ? null : value)

async function remote(query, params) {
  await initDb()
  return remoteClient.execute({ sql: query, args: params.map(normalise) })
}

/** Returns the first row (object) or undefined. */
export async function one(sql, ...params) {
  if (usingRemoteDb) {
    const result = await remote(sql, params)
    return result.rows[0] ?? undefined
  }
  await initDb()
  return localDb.prepare(sql).get(...params)
}

/** Returns every matching row. */
export async function many(sql, ...params) {
  if (usingRemoteDb) {
    const result = await remote(sql, params)
    return Array.from(result.rows)
  }
  await initDb()
  return localDb.prepare(sql).all(...params)
}

/** Executes a statement and reports how many rows changed. */
export async function run(sql, ...params) {
  if (usingRemoteDb) {
    const result = await remote(sql, params)
    return {
      changes: Number(result.rowsAffected || 0),
      lastInsertRowid: result.lastInsertRowid,
    }
  }
  await initDb()
  return localDb.prepare(sql).run(...params)
}

export const nowIso = () => new Date().toISOString()
export const uid = () => randomUUID()

export async function ensureSettings(userId) {
  const existing = await one('SELECT * FROM settings WHERE user_id = ?', userId)
  if (existing) return existing
  try {
    await run(
      'INSERT INTO settings (user_id, auto_lock_minutes, share_expiry_days, created_at) VALUES (?, 5, 7, ?)',
      userId,
      nowIso(),
    )
  } catch (error) {
    // A concurrent request may have inserted it first (UNIQUE on user_id).
    if (!/unique|constraint/i.test(String(error?.message))) throw error
  }
  return one('SELECT * FROM settings WHERE user_id = ?', userId)
}

export function publicUser(row) {
  if (!row) return null
  return { id: row.id, name: row.name, email: row.email, createdAt: row.created_at }
}

export function mapSettings(row) {
  return {
    autoLockMinutes: row?.auto_lock_minutes ?? 5,
    shareExpiryDays: row?.share_expiry_days ?? 7,
  }
}
