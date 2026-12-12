import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  createHash,
  randomBytes,
  scrypt,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import { DATA_DIR, one, publicUser } from '../db.js'

const scryptAsync = promisify(scrypt)
const SESSION_COOKIE = 'gamma_session'
const SESSION_DAYS = 30

/* ------------------------------------------------------------------ */
/*  Secrets                                                            */
/* ------------------------------------------------------------------ */

function loadSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 24) return process.env.JWT_SECRET
  const file = path.join(DATA_DIR, 'dev-secret')
  try {
    const existing = fs.readFileSync(file, 'utf8').trim()
    if (existing.length >= 32) return existing
  } catch {
    /* create below */
  }
  const generated = randomBytes(48).toString('base64url')
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true })
    fs.writeFileSync(file, generated, { mode: 0o600 })
  } catch {
    throw new Error(
      'JWT_SECRET is required when the filesystem is read-only (for example on Vercel). ' +
        'Set JWT_SECRET to a long random string in your environment.',
    )
  }
  return generated
}

export const SERVER_SECRET = loadSecret()

/* ------------------------------------------------------------------ */
/*  Password hashing                                                   */
/* ------------------------------------------------------------------ */

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('base64')
  const key = await scryptAsync(password, salt, 64)
  return { hash: Buffer.from(key).toString('base64'), salt }
}

export async function verifyPassword(password, salt, expectedHash) {
  try {
    const key = Buffer.from(await scryptAsync(password, salt, 64))
    const expected = Buffer.from(expectedHash, 'base64')
    return key.length === expected.length && timingSafeEqual(key, expected)
  } catch {
    return false
  }
}

export function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase()
}

export function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)
}

/* ------------------------------------------------------------------ */
/*  Tiny HS256 JWT (no external dependency)                            */
/* ------------------------------------------------------------------ */

const b64url = (value) => Buffer.from(value).toString('base64url')

export function signToken(payload) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = b64url(JSON.stringify(payload))
  const signature = createHmac('sha256', SERVER_SECRET).update(`${header}.${body}`).digest('base64url')
  return `${header}.${body}.${signature}`
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const expected = createHmac('sha256', SERVER_SECRET).update(`${parts[0]}.${parts[1]}`).digest()
  const supplied = Buffer.from(parts[2], 'base64url')
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
    if (!payload?.sub || typeof payload.exp !== 'number' || payload.exp * 1000 < Date.now()) return null
    return payload
  } catch {
    return null
  }
}

export function createSession(res, userId) {
  const token = signToken({
    sub: userId,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + SESSION_DAYS * 24 * 60 * 60,
  })
  const secure = process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production'
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 24 * 60 * 60}${
      secure ? '; Secure' : ''
    }`,
  )
}

export function clearSession(res) {
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`)
}

function readCookie(req, name) {
  const raw = req.headers.cookie
  if (!raw) return null
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim())
  }
  return null
}

/* ------------------------------------------------------------------ */
/*  Middleware                                                         */
/* ------------------------------------------------------------------ */

export function requireAuth(req, res, next) {
  const token = readCookie(req, SESSION_COOKIE)
  const payload = verifyToken(token)
  if (!payload) return res.status(401).json({ error: 'Please sign in to continue.' })
  one('SELECT * FROM users WHERE id = ?', payload.sub)
    .then((row) => {
      if (!row) return res.status(401).json({ error: 'Your session is no longer valid.' })
      req.user = publicUser(row)
      req.userRow = row
      next()
    })
    .catch(next)
}

export function sameOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
  const source = req.headers.origin || req.headers.referer
  if (!source) {
    if (req.headers['sec-fetch-site'] === 'same-origin') return next()
    return res.status(403).json({ error: 'Blocked cross-site request.' })
  }
  try {
    const url = new URL(source)
    const host = url.host
    if (host === req.headers.host) return next()
    const isLoopback = (value) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(String(value ?? ''))
    if (process.env.NODE_ENV !== 'production' && isLoopback(host) && isLoopback(req.headers.host)) return next()
    const allowed = (process.env.APP_ORIGIN || '')
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean)
      .map((v) => {
        try {
          return new URL(v).host
        } catch {
          return ''
        }
      })
    if (allowed.includes(host)) return next()
  } catch {
    /* fallthrough */
  }
  return res.status(403).json({ error: 'Blocked cross-site request.' })
}

const buckets = new Map()

export function rateLimit(key, limit = 8, windowMs = 10 * 60 * 1000) {
  const now = Date.now()
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k)
  }
  const bucket = buckets.get(key) ?? { count: 0, reset: now + windowMs }
  if (bucket.reset < now) {
    bucket.count = 0
    bucket.reset = now + windowMs
  }
  bucket.count += 1
  buckets.set(key, bucket)
  return bucket.count <= limit
}

/* ------------------------------------------------------------------ */
/*  PDF encryption at rest                                             */
/* ------------------------------------------------------------------ */

const FILE_KEY = scryptSync(
  process.env.FILE_ENCRYPTION_KEY || SERVER_SECRET,
  'gamma-file-vault-v1',
  32,
)

export function encryptBuffer(buffer) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', FILE_KEY, iv)
  const data = Buffer.concat([cipher.update(buffer), cipher.final()])
  return { data, iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64') }
}

export function decryptBuffer(data, iv, tag) {
  const decipher = createDecipheriv('aes-256-gcm', FILE_KEY, Buffer.from(iv, 'base64'))
  decipher.setAuthTag(Buffer.from(tag, 'base64'))
  return Buffer.concat([decipher.update(data), decipher.final()])
}

export function safeFilename(name) {
  return String(name || 'document.pdf')
    .replace(/[\\/:*?"<>|\r\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160) || 'document.pdf'
}

export function fingerprint(value) {
  return createHash('sha256').update(String(value)).digest('hex').slice(0, 16)
}

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
