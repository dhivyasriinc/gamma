import { Router } from 'express'
import { randomBytes } from 'node:crypto'
import {
  clearSession,
  createSession,
  hashPassword,
  normalizeEmail,
  rateLimit,
  requireAuth,
  sameOrigin,
  validEmail,
  verifyPassword,
  asyncHandler,
} from '../lib/security.js'
import { ensureSettings, many, mapSettings, nowIso, one, publicUser, run, uid } from '../db.js'
import { deleteStoredFile } from '../lib/storage.js'
import { seedWorkspace } from '../lib/demo.js'

const router = Router()

function validateSignup({ name, email, password }) {
  if (!name || String(name).trim().length < 2) return 'Please enter your name.'
  if (!validEmail(normalizeEmail(email))) return 'Please enter a valid email address.'
  if (!password || String(password).length < 8) return 'Use a password with at least 8 characters.'
  if (String(password).length > 200) return 'That password is too long.'
  return null
}

router.post(
  '/signup',
  sameOrigin,
  asyncHandler(async (req, res) => {
    const ip = req.ip || 'local'
    if (!rateLimit(`signup:${ip}`, 10, 60 * 60 * 1000)) {
      return res.status(429).json({ error: 'Too many sign-up attempts. Please try again later.' })
    }
    const name = String(req.body?.name ?? '').trim().slice(0, 80)
    const email = normalizeEmail(req.body?.email).slice(0, 160)
    const password = String(req.body?.password ?? '')
    const error = validateSignup({ name, email, password })
    if (error) return res.status(400).json({ error })
    if (await one('SELECT id FROM users WHERE email = ?', email)) {
      return res.status(409).json({ error: 'An account with this email already exists. Try signing in.' })
    }
    const { hash, salt } = await hashPassword(password)
    const id = uid()
    await run(
      'INSERT INTO users (id, name, email, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      id,
      name,
      email,
      hash,
      salt,
      nowIso(),
    )
    await ensureSettings(id)
    createSession(res, id)
    res.status(201).json({ user: publicUser(await one('SELECT * FROM users WHERE id = ?', id)) })
  }),
)

router.post(
  '/login',
  sameOrigin,
  asyncHandler(async (req, res) => {
    const ip = req.ip || 'local'
    if (!rateLimit(`login:${ip}`, 12, 10 * 60 * 1000)) {
      return res.status(429).json({ error: 'Too many attempts. Give it a few minutes and try again.' })
    }
    const email = normalizeEmail(req.body?.email).slice(0, 160)
    const password = String(req.body?.password ?? '')
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' })
    const row = await one('SELECT * FROM users WHERE email = ?', email)
    const valid = row ? await verifyPassword(password, row.password_salt, row.password_hash) : false
    if (!valid) return res.status(401).json({ error: 'Those credentials do not match our records.' })
    await ensureSettings(row.id)
    createSession(res, row.id)
    res.json({ user: publicUser(row) })
  }),
)

router.post('/demo', sameOrigin, asyncHandler(async (req, res) => {
  if (process.env.ALLOW_DEMO === 'false') {
    return res.status(403).json({ error: 'Demo mode is disabled on this deployment.' })
  }
  const ip = req.ip || 'local'
  if (!rateLimit(`demo:${ip}`, 12, 60 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many demo workspaces created. Please sign up instead.' })
  }
  const id = uid()
  const email = `demo-${randomBytes(5).toString('hex')}@gamma.local`
  const password = randomBytes(18).toString('base64url')
  const { hash, salt } = await hashPassword(password)
  await run(
    'INSERT INTO users (id, name, email, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    id,
    'Demo Explorer',
    email,
    hash,
    salt,
    nowIso(),
  )
  await ensureSettings(id)
  await seedWorkspace(id)
  createSession(res, id)
  res.status(201).json({ user: publicUser(await one('SELECT * FROM users WHERE id = ?', id)) })
}))

router.post('/logout', sameOrigin, (req, res) => {
  clearSession(res)
  res.json({ ok: true })
})

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user, settings: mapSettings(await ensureSettings(req.user.id)) })
  }),
)

router.patch(
  '/me',
  requireAuth,
  sameOrigin,
  asyncHandler(async (req, res) => {
    const name = req.body?.name !== undefined ? String(req.body.name).trim().slice(0, 80) : undefined
    const currentPassword = req.body?.currentPassword ? String(req.body.currentPassword) : null
    const newPassword = req.body?.newPassword ? String(req.body.newPassword) : null

    if (name !== undefined && name.length < 2) {
      return res.status(400).json({ error: 'Please keep your name at least 2 characters long.' })
    }
    if (newPassword !== null) {
      if (newPassword.length < 8) return res.status(400).json({ error: 'Your new password needs at least 8 characters.' })
      if (!currentPassword) return res.status(400).json({ error: 'Enter your current password to change it.' })
      const valid = await verifyPassword(currentPassword, req.userRow.password_salt, req.userRow.password_hash)
      if (!valid) return res.status(403).json({ error: 'Your current password is incorrect.' })
      const { hash, salt } = await hashPassword(newPassword)
      await run('UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?', hash, salt, req.user.id)
      // Credentials are end-to-end encrypted with the vault PIN, so a password
      // change does not require re-encryption here.
    }
    if (name !== undefined) await run('UPDATE users SET name = ? WHERE id = ?', name, req.user.id)
    res.json({ user: publicUser(await one('SELECT * FROM users WHERE id = ?', req.user.id)) })
  }),
)

router.delete(
  '/me',
  requireAuth,
  sameOrigin,
  asyncHandler(async (req, res) => {
    const password = String(req.body?.password ?? '')
    const valid = await verifyPassword(password, req.userRow.password_salt, req.userRow.password_hash)
    if (!valid) return res.status(403).json({ error: 'Password confirmation failed.' })
    const files = await many('SELECT stored_name FROM pdfs WHERE user_id = ?', req.user.id)
    for (const file of files) {
      await deleteStoredFile(file.stored_name)
    }
    await run('DELETE FROM users WHERE id = ?', req.user.id)
    clearSession(res)
    res.json({ ok: true })
  }),
)

router.get(
  '/export',
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.user.id
    const tables = ['tasks', 'highlights', 'done_items', 'events', 'notes', 'pdfs', 'credentials', 'chat_messages']
    const payload = {
      exportedAt: nowIso(),
      user: req.user,
      settings: mapSettings(await ensureSettings(userId)),
    }
    for (const table of tables) {
      payload[table] = await many(`SELECT * FROM ${table} WHERE user_id = ?`, userId)
    }
    res.setHeader('Content-Disposition', `attachment; filename="gamma-export-${new Date().toISOString().slice(0, 10)}.json"`)
    res.json(payload)
  }),
)

export default router
