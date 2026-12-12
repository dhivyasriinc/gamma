import { Router } from 'express'
import multer from 'multer'
import { randomBytes } from 'node:crypto'
import { asyncHandler, decryptBuffer, encryptBuffer, requireAuth, sameOrigin } from '../lib/security.js'
import { ensureSettings, many, nowIso, one, run, uid } from '../db.js'
import { deleteStoredFile, readStoredFile, writeStoredFile } from '../lib/storage.js'
import { mapPdf } from '../lib/mappers.js'

const router = Router()
router.use(requireAuth)

const MAX_MB = Math.max(
  1,
  Math.min(100, Number(process.env.UPLOAD_MAX_MB) || (process.env.VERCEL ? 4 : 25)),
)

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_MB * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const isPdfName = /\.pdf$/i.test(file.originalname || '')
    const isPdfMime = file.mimetype === 'application/pdf' || file.mimetype === 'application/x-pdf' || file.mimetype === 'application/octet-stream'
    if (!isPdfName && !isPdfMime) return cb(new Error('Only PDF files can be stored in the vault.'))
    cb(null, true)
  },
})

const SCOPE = new Set(['vault', 'note', 'event'])

function getPdf(userId, id) {
  return one('SELECT * FROM pdfs WHERE id = ? AND user_id = ?', id, userId)
}

async function assertOwner(userId, scope, ownerId) {
  if (scope === 'note') return Boolean(await one('SELECT id FROM notes WHERE id = ? AND user_id = ?', ownerId, userId))
  if (scope === 'event') return Boolean(await one('SELECT id FROM events WHERE id = ? AND user_id = ?', ownerId, userId))
  return true
}

function asciiFallback(name) {
  return String(name).replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_')
}

async function sendPdf(res, row, disposition = 'inline') {
  let encrypted
  try {
    encrypted = await readStoredFile(row.stored_name)
  } catch {
    return res.status(410).json({ error: 'This file is no longer available in storage.' })
  }
  let buffer
  try {
    buffer = decryptBuffer(encrypted, row.iv, row.tag)
  } catch {
    return res.status(500).json({ error: 'This file could not be decrypted.' })
  }
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Length', String(buffer.length))
  res.setHeader(
    'Content-Disposition',
    `${disposition}; filename="${asciiFallback(row.name)}"; filename*=UTF-8''${encodeURIComponent(row.name)}`,
  )
  res.setHeader('Cache-Control', 'private, no-store')
  return res.end(buffer)
}

/** Public download route — mounted separately in index.js. */
export const shareRouter = Router()

shareRouter.get(
  '/:token',
  asyncHandler(async (req, res) => {
    const share = await one('SELECT * FROM pdf_shares WHERE token = ?', req.params.token)
    if (!share) return res.status(404).json({ error: 'This share link is invalid.' })
    if (new Date(share.expires_at).getTime() < Date.now()) {
      await run('DELETE FROM pdf_shares WHERE token = ?', req.params.token)
      return res.status(410).json({ error: 'This share link has expired.' })
    }
    const row = await one('SELECT * FROM pdfs WHERE id = ?', share.pdf_id)
    if (!row) return res.status(404).json({ error: 'The shared file was removed.' })
    const download = req.query.download === '1' || req.query.download === 'true'
    return sendPdf(res, row, download ? 'attachment' : 'inline')
  }),
)

/* ------------------------------------------------------------------ */
/*  Authenticated PDF routes                                           */
/* ------------------------------------------------------------------ */

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json({
      pdfs: (await many('SELECT * FROM pdfs WHERE user_id = ? ORDER BY created_at DESC', req.user.id)).map(mapPdf),
      maxMb: MAX_MB,
    })
  }),
)

router.post(
  '/',
  sameOrigin,
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Choose a PDF to upload.' })
    const buffer = req.file.buffer
    if (buffer.length < 5 || buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
      return res.status(400).json({ error: 'That file does not look like a valid PDF.' })
    }
    const scope = SCOPE.has(req.body?.scope) ? req.body.scope : 'vault'
    const ownerId = req.body?.ownerId ? String(req.body.ownerId) : null
    if (scope !== 'vault' && (!ownerId || !(await assertOwner(req.user.id, scope, ownerId)))) {
      return res.status(400).json({ error: 'That attachment target could not be found.' })
    }
    const rawName = String(req.body?.name || req.file.originalname || 'document.pdf').trim()
    const name = (rawName.toLowerCase().endsWith('.pdf') ? rawName : `${rawName}.pdf`).slice(0, 160)
    const id = uid()
    const encrypted = encryptBuffer(buffer)
    const storedName = await writeStoredFile(`${id}.enc`, encrypted.data)
    try {
      await run(
        `INSERT INTO pdfs (id, user_id, name, size, mime, stored_name, iv, tag, scope, owner_id, created_at)
         VALUES (?, ?, ?, ?, 'application/pdf', ?, ?, ?, ?, ?, ?)`,
        id,
        req.user.id,
        name,
        buffer.length,
        storedName,
        encrypted.iv,
        encrypted.tag,
        scope,
        scope === 'vault' ? null : ownerId,
        nowIso(),
      )
    } catch (error) {
      await deleteStoredFile(storedName)
      throw error
    }
    res.status(201).json({ pdf: mapPdf(await getPdf(req.user.id, id)) })
  }),
)

router.get(
  '/:id/file',
  asyncHandler(async (req, res) => {
    const row = await getPdf(req.user.id, req.params.id)
    if (!row) return res.status(404).json({ error: 'That PDF could not be found.' })
    const disposition = req.query.download === '1' ? 'attachment' : 'inline'
    return sendPdf(res, row, disposition)
  }),
)

router.patch(
  '/:id',
  sameOrigin,
  asyncHandler(async (req, res) => {
    const row = await getPdf(req.user.id, req.params.id)
    if (!row) return res.status(404).json({ error: 'That PDF could not be found.' })
    const fields = []
    const params = []
    if (req.body?.name !== undefined) {
      const name = String(req.body.name).replace(/[\\/:*?"<>|\r\n]/g, ' ').trim().slice(0, 160)
      if (!name) return res.status(400).json({ error: 'Give the file a name.' })
      fields.push('name = ?')
      params.push(name.toLowerCase().endsWith('.pdf') ? name : `${name}.pdf`)
    }
    if (req.body?.scope !== undefined) {
      const scope = SCOPE.has(req.body.scope) ? req.body.scope : 'vault'
      const ownerId = req.body?.ownerId ? String(req.body.ownerId) : null
      if (scope !== 'vault' && (!ownerId || !(await assertOwner(req.user.id, scope, ownerId)))) {
        return res.status(400).json({ error: 'That attachment target could not be found.' })
      }
      fields.push('scope = ?', 'owner_id = ?')
      params.push(scope, scope === 'vault' ? null : ownerId)
    }
    if (!fields.length) return res.status(400).json({ error: 'Nothing to update.' })
    await run(`UPDATE pdfs SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`, ...params, req.params.id, req.user.id)
    res.json({ pdf: mapPdf(await getPdf(req.user.id, req.params.id)) })
  }),
)

router.post(
  '/:id/share',
  sameOrigin,
  asyncHandler(async (req, res) => {
    const row = await getPdf(req.user.id, req.params.id)
    if (!row) return res.status(404).json({ error: 'That PDF could not be found.' })
    const settings = await ensureSettings(req.user.id)
    const days = Math.max(1, Math.min(90, Number(settings.share_expiry_days) || 7))
    const token = randomBytes(24).toString('base64url')
    const expiresAt = new Date(Date.now() + days * 86400000).toISOString()
    await run(
      'INSERT INTO pdf_shares (token, pdf_id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
      token,
      row.id,
      req.user.id,
      expiresAt,
      nowIso(),
    )
    res.status(201).json({
      token,
      path: `/api/share/${token}`,
      expiresAt,
      days,
    })
  }),
)

router.delete(
  '/:id',
  sameOrigin,
  asyncHandler(async (req, res) => {
    const row = await getPdf(req.user.id, req.params.id)
    if (!row) return res.status(404).json({ error: 'That PDF could not be found.' })
    await run('DELETE FROM pdfs WHERE id = ? AND user_id = ?', req.params.id, req.user.id)
    await deleteStoredFile(row.stored_name)
    res.json({ ok: true })
  }),
)

export default router
