import { Router } from 'express'
import { asyncHandler, requireAuth, sameOrigin } from '../lib/security.js'
import { ensureSettings, many, nowIso, one, run, uid } from '../db.js'
import {
  mapDone,
  mapEvent,
  mapHighlight,
  mapNote,
  mapPdf,
  mapTask,
} from '../lib/mappers.js'

const router = Router()
router.use(requireAuth)

const COLORS = new Set(['red', 'violet', 'green', 'amber', 'blue', 'slate'])
const PRIORITIES = new Set(['urgent', 'high', 'normal', 'low'])
const STATUSES = new Set(['applied', 'shortlisted', 'interview', 'upcoming', 'won', 'rejected'])

const cleanText = (value, max = 500) => String(value ?? '').replace(/\r\n/g, '\n').trim().slice(0, max)
const isDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
const isTime = (value) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
const color = (value, fallback = 'slate') => (COLORS.has(value) ? value : fallback)
const today = () => new Date().toISOString().slice(0, 10)

async function getTask(userId, id) {
  return one('SELECT * FROM tasks WHERE id = ? AND user_id = ?', id, userId)
}
async function getEvent(userId, id) {
  return one('SELECT * FROM events WHERE id = ? AND user_id = ?', id, userId)
}
async function getNote(userId, id) {
  return one('SELECT * FROM notes WHERE id = ? AND user_id = ?', id, userId)
}

/* ------------------------------------------------------------------ */
/*  Workspace snapshot                                                 */
/* ------------------------------------------------------------------ */

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const userId = req.user.id
    const settings = await ensureSettings(userId)
    res.json({
      user: req.user,
      settings: {
        autoLockMinutes: settings.auto_lock_minutes,
        shareExpiryDays: settings.share_expiry_days,
      },
      tasks: (await many('SELECT * FROM tasks WHERE user_id = ? ORDER BY date ASC, COALESCE(time, \'99:99\') ASC', userId)).map(mapTask),
      highlights: (await many('SELECT * FROM highlights WHERE user_id = ? ORDER BY date ASC', userId)).map(mapHighlight),
      done: (await many('SELECT * FROM done_items WHERE user_id = ? ORDER BY date DESC, created_at DESC', userId)).map(mapDone),
      events: (await many('SELECT * FROM events WHERE user_id = ? ORDER BY date ASC', userId)).map(mapEvent),
      notes: (await many('SELECT * FROM notes WHERE user_id = ? ORDER BY pinned DESC, updated_at DESC', userId)).map(mapNote),
      pdfs: (await many('SELECT * FROM pdfs WHERE user_id = ? ORDER BY created_at DESC', userId)).map(mapPdf),
      credentials: (await many('SELECT * FROM credentials WHERE user_id = ? ORDER BY updated_at DESC', userId)).map((row) => ({
        id: row.id,
        label: row.label,
        blob: row.blob,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
    })
  }),
)

/* ------------------------------------------------------------------ */
/*  Tasks                                                              */
/* ------------------------------------------------------------------ */

router.post(
  '/tasks',
  sameOrigin,
  asyncHandler(async (req, res) => {
    const title = cleanText(req.body?.title, 200)
    if (!title) return res.status(400).json({ error: 'Give your task a title.' })
    const date = isDate(req.body?.date) ? req.body.date : today()
    const time = isTime(req.body?.time) ? req.body.time : null
    const stamp = nowIso()
    const id = uid()
    await run(
      `INSERT INTO tasks (id, user_id, title, notes, date, time, color, priority, done, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      id,
      req.user.id,
      title,
      cleanText(req.body?.notes, 4000),
      date,
      time,
      color(req.body?.color),
      PRIORITIES.has(req.body?.priority) ? req.body.priority : 'normal',
      stamp,
      stamp,
    )
    res.status(201).json({ task: mapTask(await getTask(req.user.id, id)) })
  }),
)

router.patch(
  '/tasks/:id',
  sameOrigin,
  asyncHandler(async (req, res) => {
    const existing = await getTask(req.user.id, req.params.id)
    if (!existing) return res.status(404).json({ error: 'That task no longer exists.' })
    const fields = []
    const params = []
    const body = req.body ?? {}

    if (body.title !== undefined) {
      const title = cleanText(body.title, 200)
      if (!title) return res.status(400).json({ error: 'Give your task a title.' })
      fields.push('title = ?')
      params.push(title)
    }
    if (body.notes !== undefined) {
      fields.push('notes = ?')
      params.push(cleanText(body.notes, 4000))
    }
    if (body.date !== undefined) {
      if (!isDate(body.date)) return res.status(400).json({ error: 'Pick a valid date.' })
      fields.push('date = ?')
      params.push(body.date)
    }
    if (body.time !== undefined) {
      if (body.time !== null && !isTime(body.time)) return res.status(400).json({ error: 'Pick a valid time.' })
      fields.push('time = ?')
      params.push(body.time)
    }
    if (body.color !== undefined) {
      fields.push('color = ?')
      params.push(color(body.color))
    }
    if (body.priority !== undefined) {
      fields.push('priority = ?')
      params.push(PRIORITIES.has(body.priority) ? body.priority : 'normal')
    }
    if (body.done !== undefined) {
      fields.push('done = ?')
      params.push(body.done ? 1 : 0)
      if (body.done && !existing.done) {
        const already = await one(
          'SELECT id FROM done_items WHERE user_id = ? AND source_id = ?',
          req.user.id,
          existing.id,
        )
        if (!already) {
          await run(
            'INSERT INTO done_items (id, user_id, text, date, source_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
            uid(),
            req.user.id,
            existing.title,
            existing.date,
            existing.id,
            nowIso(),
          )
        }
      }
      if (!body.done && existing.done) {
        await run('DELETE FROM done_items WHERE user_id = ? AND source_id = ?', req.user.id, existing.id)
      }
    }
    if (!fields.length) return res.status(400).json({ error: 'Nothing to update.' })

    fields.push('updated_at = ?')
    params.push(nowIso())
    await run(`UPDATE tasks SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`, ...params, req.params.id, req.user.id)
    res.json({ task: mapTask(await getTask(req.user.id, req.params.id)) })
  }),
)

router.delete('/tasks/:id', sameOrigin, asyncHandler(async (req, res) => {
  const result = await run('DELETE FROM tasks WHERE id = ? AND user_id = ?', req.params.id, req.user.id)
  if (!result.changes) return res.status(404).json({ error: 'That task no longer exists.' })
  await run('DELETE FROM done_items WHERE user_id = ? AND source_id = ?', req.user.id, req.params.id)
  res.json({ ok: true })
}))

/* ------------------------------------------------------------------ */
/*  Day highlights                                                     */
/* ------------------------------------------------------------------ */

router.put(
  '/highlights',
  sameOrigin,
  asyncHandler(async (req, res) => {
    const date = req.body?.date
    if (!isDate(date)) return res.status(400).json({ error: 'Pick a valid date to highlight.' })
    const tone = color(req.body?.color, 'red')
    const label = cleanText(req.body?.label, 60)
    await run(
      `INSERT INTO highlights (id, user_id, date, color, label, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, date) DO UPDATE SET color = excluded.color, label = excluded.label`,
      uid(),
      req.user.id,
      date,
      tone,
      label,
      nowIso(),
    )
    res.json({ highlight: mapHighlight(await one('SELECT * FROM highlights WHERE user_id = ? AND date = ?', req.user.id, date)) })
  }),
)

router.delete('/highlights/:date', sameOrigin, asyncHandler(async (req, res) => {
  const result = await run('DELETE FROM highlights WHERE user_id = ? AND date = ?', req.user.id, req.params.date)
  if (!result.changes) return res.status(404).json({ error: 'No highlight on that date.' })
  res.json({ ok: true })
}))

/* ------------------------------------------------------------------ */
/*  Things I Done                                                      */
/* ------------------------------------------------------------------ */

router.post(
  '/done',
  sameOrigin,
  asyncHandler(async (req, res) => {
    const text = cleanText(req.body?.text, 280)
    if (!text) return res.status(400).json({ error: 'What did you get done?' })
    const date = isDate(req.body?.date) ? req.body.date : today()
    const id = uid()
    await run(
      'INSERT INTO done_items (id, user_id, text, date, source_id, created_at) VALUES (?, ?, ?, ?, NULL, ?)',
      id,
      req.user.id,
      text,
      date,
      nowIso(),
    )
    res.status(201).json({ item: mapDone(await one('SELECT * FROM done_items WHERE id = ? AND user_id = ?', id, req.user.id)) })
  }),
)

router.patch(
  '/done/:id',
  sameOrigin,
  asyncHandler(async (req, res) => {
    const text = cleanText(req.body?.text, 280)
    if (!text) return res.status(400).json({ error: 'Keep the entry short and readable.' })
    const result = await run('UPDATE done_items SET text = ? WHERE id = ? AND user_id = ?', text, req.params.id, req.user.id)
    if (!result.changes) return res.status(404).json({ error: 'That entry no longer exists.' })
    res.json({ item: mapDone(await one('SELECT * FROM done_items WHERE id = ? AND user_id = ?', req.params.id, req.user.id)) })
  }),
)

router.delete('/done/:id', sameOrigin, asyncHandler(async (req, res) => {
  const result = await run('DELETE FROM done_items WHERE id = ? AND user_id = ?', req.params.id, req.user.id)
  if (!result.changes) return res.status(404).json({ error: 'That entry no longer exists.' })
  res.json({ ok: true })
}))

/* ------------------------------------------------------------------ */
/*  Events Applied                                                     */
/* ------------------------------------------------------------------ */

function eventInput(body, partial = false) {
  const output = {}
  if (!partial || body.title !== undefined) {
    output.title = cleanText(body.title, 160)
  }
  if (body.org !== undefined) output.org = cleanText(body.org, 120)
  if (!partial || body.date !== undefined) {
    output.date = isDate(body.date) ? body.date : today()
  }
  if (body.status !== undefined) output.status = STATUSES.has(body.status) ? body.status : 'applied'
  if (body.notes !== undefined) output.notes = cleanText(body.notes, 3000)
  if (body.color !== undefined) output.color = color(body.color, 'violet')
  return output
}

router.post(
  '/events',
  sameOrigin,
  asyncHandler(async (req, res) => {
    const data = eventInput(req.body ?? {})
    if (!data.title) return res.status(400).json({ error: 'Add an event or application title.' })
    const stamp = nowIso()
    const id = uid()
    await run(
      `INSERT INTO events (id, user_id, title, org, date, status, notes, color, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      req.user.id,
      data.title,
      data.org ?? '',
      data.date,
      data.status ?? 'applied',
      data.notes ?? '',
      data.color ?? 'violet',
      stamp,
      stamp,
    )
    res.status(201).json({ event: mapEvent(await getEvent(req.user.id, id)) })
  }),
)

router.patch(
  '/events/:id',
  sameOrigin,
  asyncHandler(async (req, res) => {
    const existing = await getEvent(req.user.id, req.params.id)
    if (!existing) return res.status(404).json({ error: 'That event no longer exists.' })
    const data = eventInput(req.body ?? {}, true)
    if (data.title !== undefined && !data.title) return res.status(400).json({ error: 'Add an event title.' })
    const fields = []
    const params = []
    for (const [key, value] of Object.entries(data)) {
      fields.push(`${key} = ?`)
      params.push(value)
    }
    if (!fields.length) return res.status(400).json({ error: 'Nothing to update.' })
    fields.push('updated_at = ?')
    params.push(nowIso())
    await run(`UPDATE events SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`, ...params, req.params.id, req.user.id)
    res.json({ event: mapEvent(await getEvent(req.user.id, req.params.id)) })
  }),
)

router.delete('/events/:id', sameOrigin, asyncHandler(async (req, res) => {
  const result = await run('DELETE FROM events WHERE id = ? AND user_id = ?', req.params.id, req.user.id)
  if (!result.changes) return res.status(404).json({ error: 'That event no longer exists.' })
  await run("UPDATE pdfs SET scope = 'vault', owner_id = NULL WHERE user_id = ? AND scope = 'event' AND owner_id = ?", req.user.id, req.params.id)
  res.json({ ok: true })
}))

/* ------------------------------------------------------------------ */
/*  Short notes                                                        */
/* ------------------------------------------------------------------ */

router.post(
  '/notes',
  sameOrigin,
  asyncHandler(async (req, res) => {
    const title = cleanText(req.body?.title, 120)
    const body = cleanText(req.body?.body, 8000)
    if (!title && !body) return res.status(400).json({ error: 'Add a title or a few words first.' })
    const stamp = nowIso()
    const id = uid()
    await run(
      'INSERT INTO notes (id, user_id, title, body, color, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      id,
      req.user.id,
      title || body.slice(0, 52),
      body,
      color(req.body?.color, 'amber'),
      req.body?.pinned ? 1 : 0,
      stamp,
      stamp,
    )
    res.status(201).json({ note: mapNote(await getNote(req.user.id, id)) })
  }),
)

router.patch(
  '/notes/:id',
  sameOrigin,
  asyncHandler(async (req, res) => {
    const existing = await getNote(req.user.id, req.params.id)
    if (!existing) return res.status(404).json({ error: 'That note no longer exists.' })
    const fields = []
    const params = []
    const body = req.body ?? {}
    if (body.title !== undefined) {
      fields.push('title = ?')
      params.push(cleanText(body.title, 120))
    }
    if (body.body !== undefined) {
      fields.push('body = ?')
      params.push(cleanText(body.body, 8000))
    }
    if (body.color !== undefined) {
      fields.push('color = ?')
      params.push(color(body.color, 'amber'))
    }
    if (body.pinned !== undefined) {
      fields.push('pinned = ?')
      params.push(body.pinned ? 1 : 0)
    }
    if (!fields.length) return res.status(400).json({ error: 'Nothing to update.' })
    fields.push('updated_at = ?')
    params.push(nowIso())
    await run(`UPDATE notes SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`, ...params, req.params.id, req.user.id)
    res.json({ note: mapNote(await getNote(req.user.id, req.params.id)) })
  }),
)

router.delete('/notes/:id', sameOrigin, asyncHandler(async (req, res) => {
  const result = await run('DELETE FROM notes WHERE id = ? AND user_id = ?', req.params.id, req.user.id)
  if (!result.changes) return res.status(404).json({ error: 'That note no longer exists.' })
  await run("UPDATE pdfs SET scope = 'vault', owner_id = NULL WHERE user_id = ? AND scope = 'note' AND owner_id = ?", req.user.id, req.params.id)
  res.json({ ok: true })
}))

/* ------------------------------------------------------------------ */
/*  Global search                                                      */
/* ------------------------------------------------------------------ */

router.get('/search', asyncHandler(async (req, res) => {
  const q = String(req.query.q ?? '').trim().slice(0, 80)
  if (q.length < 2) return res.json({ results: [] })
  const term = `%${q.replace(/[\\%_]/g, '\\$&')}%`
  const like = `LIKE ? ESCAPE '\\'`
  const userId = req.user.id
  const items = []

  const tasks = await many(
    `SELECT id, title, date FROM tasks WHERE user_id = ? AND lower(title) ${like} ORDER BY date DESC LIMIT 5`,
    userId,
    term.toLowerCase(),
  )
  tasks.forEach((row) => items.push({ type: 'task', id: row.id, title: row.title, subtitle: row.date, date: row.date }))

  const events = await many(
    `SELECT id, title, date, status FROM events WHERE user_id = ? AND (lower(title) ${like} OR lower(org) ${like}) ORDER BY date DESC LIMIT 4`,
    userId,
    term.toLowerCase(),
    term.toLowerCase(),
  )
  events.forEach((row) => items.push({ type: 'event', id: row.id, title: row.title, subtitle: `${row.status} · ${row.date}`, date: row.date }))

  const notes = await many(
    `SELECT id, title, body FROM notes WHERE user_id = ? AND (lower(title) ${like} OR lower(body) ${like}) ORDER BY updated_at DESC LIMIT 4`,
    userId,
    term.toLowerCase(),
    term.toLowerCase(),
  )
  notes.forEach((row) => items.push({ type: 'note', id: row.id, title: row.title || 'Untitled note', subtitle: row.body.slice(0, 80) }))

  const pdfs = await many(
    `SELECT id, name, size FROM pdfs WHERE user_id = ? AND lower(name) ${like} ORDER BY created_at DESC LIMIT 4`,
    userId,
    term.toLowerCase(),
  )
  pdfs.forEach((row) => items.push({ type: 'pdf', id: row.id, title: row.name, subtitle: `${Math.max(1, Math.round(row.size / 1024))} KB` }))

  const done = await many(
    `SELECT id, text, date FROM done_items WHERE user_id = ? AND lower(text) ${like} ORDER BY date DESC LIMIT 3`,
    userId,
    term.toLowerCase(),
  )
  done.forEach((row) => items.push({ type: 'done', id: row.id, title: row.text, subtitle: row.date, date: row.date }))

  res.json({ results: items })
}))

export default router
