import { Router } from 'express'
import { asyncHandler, requireAuth, sameOrigin, verifyPassword } from '../lib/security.js'
import { ensureSettings, mapSettings, many, nowIso, one, run, uid } from '../db.js'
import { mapCredential } from '../lib/mappers.js'

const router = Router()
router.use(requireAuth)

const BLOB_RE = /^[A-Za-z0-9+/=]{12,}:[A-Za-z0-9+/=]{12,}$/
const AUTO_LOCK = new Set([0, 2, 5, 10, 30])
const SHARE_DAYS = new Set([1, 3, 7, 30])

/* ------------------------------------------------------------------ */
/*  Vault metadata (the PIN + key never leave the client)              */
/* ------------------------------------------------------------------ */

router.get(
  '/vault',
  asyncHandler(async (req, res) => {
    const row = await one('SELECT * FROM vaults WHERE user_id = ?', req.user.id)
    if (!row) return res.json({ exists: false })
    res.json({
      exists: true,
      salt: row.salt,
      verifier: row.verifier,
      iterations: row.iterations,
    })
  }),
)

router.post(
  '/vault/init',
  sameOrigin,
  asyncHandler(async (req, res) => {
    if (await one('SELECT user_id FROM vaults WHERE user_id = ?', req.user.id)) {
      return res.status(409).json({ error: 'Your vault PIN is already set. Unlock it instead.' })
    }
    const salt = String(req.body?.salt ?? '')
    const verifier = String(req.body?.verifier ?? '')
    const iterations = Number(req.body?.iterations)
    if (!/^[A-Za-z0-9+/=]{16,64}$/.test(salt)) return res.status(400).json({ error: 'Invalid vault salt.' })
    if (!BLOB_RE.test(verifier) || verifier.length > 2000) return res.status(400).json({ error: 'Invalid vault verifier.' })
    if (!Number.isFinite(iterations) || iterations < 100000 || iterations > 1000000) {
      return res.status(400).json({ error: 'Unsupported key derivation strength.' })
    }
    await run(
      'INSERT INTO vaults (user_id, salt, verifier, iterations, created_at) VALUES (?, ?, ?, ?, ?)',
      req.user.id,
      salt,
      verifier,
      Math.floor(iterations),
      nowIso(),
    )
    res.status(201).json({ ok: true })
  }),
)

router.delete(
  '/vault',
  sameOrigin,
  asyncHandler(async (req, res) => {
    const password = String(req.body?.password ?? '')
    const valid = await verifyPassword(password, req.userRow.password_salt, req.userRow.password_hash)
    if (!valid) return res.status(403).json({ error: 'Password confirmation failed.' })
    await run('DELETE FROM credentials WHERE user_id = ?', req.user.id)
    await run('DELETE FROM vaults WHERE user_id = ?', req.user.id)
    res.json({ ok: true })
  }),
)

/* ------------------------------------------------------------------ */
/*  Encrypted credential blobs                                         */
/* ------------------------------------------------------------------ */

router.get(
  '/credentials',
  asyncHandler(async (req, res) => {
    res.json({
      credentials: (await many('SELECT * FROM credentials WHERE user_id = ? ORDER BY updated_at DESC', req.user.id)).map(
        mapCredential,
      ),
    })
  }),
)

router.post(
  '/credentials',
  sameOrigin,
  asyncHandler(async (req, res) => {
    if (!await one('SELECT user_id FROM vaults WHERE user_id = ?', req.user.id)) {
      return res.status(409).json({ error: 'Set up your vault PIN before saving a credential.' })
    }
    const label = String(req.body?.label ?? '').replace(/\s+/g, ' ').trim().slice(0, 80)
    const blob = String(req.body?.blob ?? '')
    if (!label) return res.status(400).json({ error: 'Give this login a label, such as “GitHub”.' })
    if (!BLOB_RE.test(blob) || blob.length > 16000) {
      return res.status(400).json({ error: 'The encrypted payload was malformed. Unlock the vault and try again.' })
    }
    const stamp = nowIso()
    const id = uid()
    await run(
      'INSERT INTO credentials (id, user_id, label, blob, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      id,
      req.user.id,
      label,
      blob,
      stamp,
      stamp,
    )
    res.status(201).json({ credential: mapCredential(await one('SELECT * FROM credentials WHERE id = ? AND user_id = ?', id, req.user.id)) })
  }),
)

router.patch(
  '/credentials/:id',
  sameOrigin,
  asyncHandler(async (req, res) => {
    const existing = await one('SELECT * FROM credentials WHERE id = ? AND user_id = ?', req.params.id, req.user.id)
    if (!existing) return res.status(404).json({ error: 'That credential no longer exists.' })
    const fields = []
    const params = []
    if (req.body?.label !== undefined) {
      const label = String(req.body.label).replace(/\s+/g, ' ').trim().slice(0, 80)
      if (!label) return res.status(400).json({ error: 'Give this login a label.' })
      fields.push('label = ?')
      params.push(label)
    }
    if (req.body?.blob !== undefined) {
      const blob = String(req.body.blob)
      if (!BLOB_RE.test(blob) || blob.length > 16000) return res.status(400).json({ error: 'Malformed encrypted payload.' })
      fields.push('blob = ?')
      params.push(blob)
    }
    if (!fields.length) return res.status(400).json({ error: 'Nothing to update.' })
    fields.push('updated_at = ?')
    params.push(nowIso())
    await run(`UPDATE credentials SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`, ...params, req.params.id, req.user.id)
    res.json({ credential: mapCredential(await one('SELECT * FROM credentials WHERE id = ? AND user_id = ?', req.params.id, req.user.id)) })
  }),
)

router.delete('/credentials/:id', sameOrigin, asyncHandler(async (req, res) => {
  const result = await run('DELETE FROM credentials WHERE id = ? AND user_id = ?', req.params.id, req.user.id)
  if (!result.changes) return res.status(404).json({ error: 'That credential no longer exists.' })
  res.json({ ok: true })
}))

/* ------------------------------------------------------------------ */
/*  Settings                                                           */
/* ------------------------------------------------------------------ */

router.get(
  '/settings',
  asyncHandler(async (req, res) => {
    res.json({ settings: mapSettings(await ensureSettings(req.user.id)) })
  }),
)

router.patch(
  '/settings',
  sameOrigin,
  asyncHandler(async (req, res) => {
    await ensureSettings(req.user.id)
    const fields = []
    const params = []
    if (req.body?.autoLockMinutes !== undefined) {
      const value = Number(req.body.autoLockMinutes)
      if (!AUTO_LOCK.has(value)) return res.status(400).json({ error: 'Choose a supported auto-lock window.' })
      fields.push('auto_lock_minutes = ?')
      params.push(value)
    }
    if (req.body?.shareExpiryDays !== undefined) {
      const value = Number(req.body.shareExpiryDays)
      if (!SHARE_DAYS.has(value)) return res.status(400).json({ error: 'Choose a supported share expiry.' })
      fields.push('share_expiry_days = ?')
      params.push(value)
    }
    if (!fields.length) return res.status(400).json({ error: 'Nothing to update.' })
    await run(`UPDATE settings SET ${fields.join(', ')} WHERE user_id = ?`, ...params, req.user.id)
    res.json({ settings: mapSettings(await ensureSettings(req.user.id)) })
  }),
)

export default router
