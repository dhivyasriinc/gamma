import {
  addDays,
  addMonths,
  addWeeks,
  format,
  getDay,
  parseISO,
  startOfDay,
  startOfWeek,
} from 'date-fns'
import { many, nowIso, one, run, uid } from '../db.js'

/* ------------------------------------------------------------------ */
/*  Vocabulary                                                         */
/* ------------------------------------------------------------------ */

const MONTHS = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3,
  may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8,
  september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
}

const WEEKDAYS = {
  sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2,
  wednesday: 3, wed: 3, thursday: 4, thu: 4, thur: 4, thurs: 4, friday: 5, fri: 5,
  saturday: 6, sat: 6,
}

const WEEKDAY_RE =
  '(sunday|sun|monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat)'

const COLOR_WORDS = {
  red: ['red', 'coral', 'urgent', 'scarlet', 'crimson'],
  violet: ['purple', 'violet', 'grape', 'lavender', 'lilac'],
  green: ['green', 'emerald', 'mint', 'jade'],
  amber: ['amber', 'yellow', 'gold', 'orange', 'mustard'],
  blue: ['blue', 'sky', 'ocean', 'cyan', 'teal'],
  slate: ['grey', 'gray', 'slate', 'neutral'],
}

const VALID_COLORS = new Set(['red', 'violet', 'green', 'amber', 'blue', 'slate'])
const EVENT_STATUSES = {
  applied: ['applied', 'application sent', 'submitted', 'registered'],
  shortlisted: ['shortlisted', 'shortlist', 'selected for next round'],
  interview: ['interview', 'interview scheduled', 'interviewing'],
  upcoming: ['upcoming', 'scheduled'],
  won: ['won', 'accepted', 'selected', 'offer'],
  rejected: ['rejected', 'not selected', 'declined'],
}

/* ------------------------------------------------------------------ */
/*  Small helpers                                                      */
/* ------------------------------------------------------------------ */

const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()
const lower = (value) => clean(value).toLowerCase()
const cap = (value) => (value ? value.charAt(0).toUpperCase() + value.slice(1) : value)
const plainDate = (date) => format(date, 'yyyy-MM-dd')
const prettyDate = (date) => format(date, 'EEE, MMM d')
const isoDate = (value) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null

function todayFrom(localDate) {
  const safe = isoDate(localDate)
  return safe ? parseISO(safe) : startOfDay(new Date())
}

function formatTime(value) {
  if (!value || !/^\d{2}:\d{2}$/.test(value)) return ''
  const [h, m] = value.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour = h % 12 === 0 ? 12 : h % 12
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`
}

function colorFrom(text) {
  const t = lower(text)
  for (const [color, words] of Object.entries(COLOR_WORDS)) {
    if (words.some((word) => new RegExp(`\\b${word}\\b`).test(t))) return color
  }
  return null
}

function statusFrom(text) {
  const t = lower(text)
  let best = null
  let bestIndex = -1
  for (const [status, words] of Object.entries(EVENT_STATUSES)) {
    for (const word of words) {
      const index = t.lastIndexOf(word)
      if (index > bestIndex) {
        bestIndex = index
        best = status
      }
    }
  }
  return best ?? 'applied'
}

function ensureColor(value, fallback = 'slate') {
  return VALID_COLORS.has(value) ? value : fallback
}

/* ------------------------------------------------------------------ */
/*  Natural-language date parsing                                      */
/* ------------------------------------------------------------------ */

function parseTime(text) {
  const lowerText = lower(text)
  let match = lowerText.match(/\b(?:at\s+|@\s*)?(\d{1,2}):(\d{2})\s*(am|pm)?\b/)
  if (match) {
    let hour = Number(match[1])
    const minute = Number(match[2])
    const suffix = match[3]
    if (suffix === 'pm' && hour < 12) hour += 12
    if (suffix === 'am' && hour === 12) hour = 0
    if (hour <= 23 && minute <= 59) {
      return { time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`, raw: match[0] }
    }
  }
  match = lowerText.match(/\b(?:at\s+|@\s*)(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/)
  if (!match) match = lowerText.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/)
  if (match) {
    let hour = Number(match[1])
    const minute = Number(match[2] ?? 0)
    const suffix = match[3]
    if (suffix === 'pm' && hour < 12) hour += 12
    if (suffix === 'am' && hour === 12) hour = 0
    if (hour <= 23 && minute <= 59) {
      return { time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`, raw: match[0] }
    }
  }
  if (/\bnoon\b/.test(lowerText)) return { time: '12:00', raw: 'noon' }
  if (/\bmorning\b/.test(lowerText)) return { time: '09:00', raw: 'morning' }
  if (/\bafternoon\b/.test(lowerText)) return { time: '15:00', raw: 'afternoon' }
  if (/\bevening\b|\btonight\b/.test(lowerText)) return { time: '19:00', raw: 'evening' }
  return { time: null, raw: '' }
}

/** Finds every date phrase in `text`, ordered by where it appears. */
export function findDates(text, ref) {
  const source = String(text ?? '')
  const lowerText = source.toLowerCase()
  const found = []
  const push = (date, raw, index) => {
    if (!date || Number.isNaN(date.getTime())) return
    found.push({ date: startOfDay(date), raw, index })
  }

  let m = lowerText.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/)
  if (m) push(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])), m[0], m.index ?? 0)

  const monthRe =
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?\b/
  m = lowerText.match(monthRe)
  if (m) {
    const month = MONTHS[m[1].replace('.', '')]
    const day = Number(m[2])
    const year = m[3] ? Number(m[3]) : ref.getFullYear()
    if (month !== undefined && day >= 1 && day <= 31) {
      let date = new Date(year, month, day)
      if (!m[3] && date.getTime() < addDays(ref, -180).getTime()) date = new Date(year + 1, month, day)
      push(date, m[0], m.index ?? 0)
    }
  }

  const dayMonthRe =
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:,?\s*(\d{4}))?\b/
  m = lowerText.match(dayMonthRe)
  if (m) {
    const month = MONTHS[m[2]]
    const day = Number(m[1])
    const year = m[3] ? Number(m[3]) : ref.getFullYear()
    if (month !== undefined && day >= 1 && day <= 31) push(new Date(year, month, day), m[0], m.index ?? 0)
  }

  m = lowerText.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/)
  if (m) {
    const day = Number(m[1])
    const month = Number(m[2]) - 1
    let year = m[3] ? Number(m[3]) : ref.getFullYear()
    if (year < 100) year += 2000
    if (day >= 1 && day <= 31 && month >= 0 && month <= 11) push(new Date(year, month, day), m[0], m.index ?? 0)
  }

  const relativeRe =
    /\b(today|tonight|tomorrow|day after tomorrow|next week|next month|this weekend|next weekend)\b/
  m = lowerText.match(relativeRe)
  if (m) {
    const phrase = m[1]
    let date = ref
    if (phrase === 'tomorrow' || phrase === 'tonight') date = addDays(ref, 1)
    if (phrase === 'day after tomorrow') date = addDays(ref, 2)
    if (phrase === 'next week') date = addWeeks(startOfWeek(ref, { weekStartsOn: 1 }), 1)
    if (phrase === 'next month') date = addMonths(ref, 1)
    if (phrase === 'this weekend') date = addDays(ref, (6 - getDay(ref) + 7) % 7)
    if (phrase === 'next weekend') date = addWeeks(addDays(ref, (6 - getDay(ref) + 7) % 7), 1)
    push(date, m[0], m.index ?? 0)
  }

  m = lowerText.match(/\bin\s+(\d{1,3})\s+(day|days|week|weeks|month|months)\b/)
  if (m) {
    const amount = Number(m[1])
    const unit = m[2]
    const date = unit.startsWith('day')
      ? addDays(ref, amount)
      : unit.startsWith('week')
        ? addWeeks(ref, amount)
        : addMonths(ref, amount)
    push(date, m[0], m.index ?? 0)
  }

  const weekdayRe = new RegExp(`\\b(?:(next|this|coming|on)\\s+)?${WEEKDAY_RE}\\b`, 'i')
  let searchFrom = 0
  while (searchFrom < lowerText.length) {
    const slice = lowerText.slice(searchFrom)
    const wm = slice.match(weekdayRe)
    if (!wm) break
    const index = searchFrom + (wm.index ?? 0)
    const prefix = wm[1]
    const day = WEEKDAYS[wm[2].toLowerCase()]
    if (day !== undefined) {
      let diff = (day - getDay(ref) + 7) % 7
      if (prefix === 'next' && diff === 0) diff = 7
      const date = addDays(ref, diff)
      push(date, wm[0], index)
    }
    searchFrom = index + wm[0].length
    if (searchFrom <= index) break
  }

  // De-duplicate overlapping phrases, keeping the earliest occurrence.
  const seen = new Set()
  return found
    .sort((a, b) => a.index - b.index || b.raw.length - a.raw.length)
    .filter((item) => {
      const key = plainDate(item.date) + ':' + item.index
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}

function stripPhrases(text, phrases) {
  let output = String(text ?? '')
  const all = [...new Set(phrases.filter(Boolean))].sort((a, b) => b.length - a.length)
  for (const phrase of all) {
    if (!phrase) continue
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    output = output.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), ' ')
  }
  return output
}

/* ------------------------------------------------------------------ */
/*  Title extraction                                                   */
/* ------------------------------------------------------------------ */

const TITLE_NOISE =
  /\b(?:and\s+)?(?:please\s+)?(?:highlight|highlights|highlighted|colour|color|mark)\s+(?:it|this|that|the\s+date)?\s*(?:in|with|as|to)?\s*(?:red|coral|purple|violet|green|emerald|yellow|amber|gold|blue|sky|grey|gray|slate|urgent)?\b/gi

function extractTitle(raw, datePhrase, timePhrase, cleanVerbs = true) {
  let text = ` ${String(raw ?? '')} `
  text = stripPhrases(text, [datePhrase, timePhrase])
  text = text.replace(TITLE_NOISE, ' ')
  text = text.replace(/\b(?:in|with|as)\s+(red|coral|purple|violet|green|emerald|yellow|amber|gold|blue|sky)\b/gi, ' ')
  text = text.replace(/\b(?:at|on|for|by|due)\s*$/i, ' ')
  text = text.replace(/\s+(?:at|on|by|for)\s*$/i, ' ')
  text = text.replace(/\b(?:and|&|,)\s*$/i, ' ')
  if (cleanVerbs) {
    text = text.replace(
      /^\s*(?:hey|hi|okay|ok|please|can you|could you|would you|i want to|i need to|i have to|don't forget to|remind me to|remind me|schedule|add|create|set|put|new task(?: for)?|task(?: for)?|todo(?: for)?|to-do(?: for)?|remember to|note down|jot down)\b[\s:,-]*/i,
      '',
    )
    text = text.replace(/^\s*(?:a|an|the|my)\s+(?:task|meeting|event|reminder)\b[\s:,-]*/i, '')
  }
  text = text.replace(/^[\s"'“”‘’\-–—:,.]+|[\s"'“”‘’\-–—:,.]+$/g, '')
  text = text.replace(/\s+(?:at|on|in|for|by|from|to)\s*$/i, ' ')
  text = text.replace(/^[\s"'“”‘’\-–—:,.]+|[\s"'“”‘’\-–—:,.]+$/g, '')
  text = text.replace(/\s{2,}/g, ' ').trim()
  if (!text) return 'Untitled task'
  return cap(text)
}

function normalizeTitle(value) {
  return lower(value)
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\b(task|event|meeting|reminder|the|my|a|an)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function titleMatches(candidate, needle) {
  const a = normalizeTitle(candidate)
  const b = normalizeTitle(needle)
  if (!b) return false
  return a.includes(b) || b.includes(a)
}

/* ------------------------------------------------------------------ */
/*  Data lookups                                                       */
/* ------------------------------------------------------------------ */

async function tasksAround(userId, ref) {
  return await many(
    `SELECT * FROM tasks
      WHERE user_id = ? AND date BETWEEN ? AND ?
      ORDER BY date ASC, COALESCE(time, '99:99') ASC`,
    userId,
    plainDate(addDays(ref, -21)),
    plainDate(addDays(ref, 45)),
  )
}

async function findTask(userId, ref, { title, date, weekday, includeDone = false }) {
  let rows = await tasksAround(userId, ref)
  if (!includeDone) rows = rows.filter((row) => !row.done)
  if (date) rows = rows.filter((row) => row.date === plainDate(date))
  if (weekday !== undefined) rows = rows.filter((row) => getDay(parseISO(row.date)) === weekday)
  if (title) {
    const matches = rows.filter((row) => titleMatches(row.title, title))
    if (matches.length) return matches[0]
    const broad = await many(
      `SELECT * FROM tasks WHERE user_id = ? AND lower(title) LIKE ? ORDER BY date ASC LIMIT 5`,
      userId,
      `%${normalizeTitle(title) || lower(title)}%`,
    )
    if (broad.length) return broad[0]
  }
  return rows[0] ?? null
}

async function findEvent(userId, ref, { title, date }) {
  let rows = await many(
    'SELECT * FROM events WHERE user_id = ? ORDER BY date ASC',
    userId,
  )
  if (date) rows = rows.filter((row) => row.date === plainDate(date))
  if (title) {
    const matches = rows.filter((row) => titleMatches(row.title, title))
    if (matches.length) return matches[0]
  }
  const upcoming = rows.filter((row) => row.date >= plainDate(ref))
  return upcoming[0] ?? rows[0] ?? null
}

async function findNote(userId, title) {
  const rows = await many('SELECT * FROM notes WHERE user_id = ? ORDER BY updated_at DESC', userId)
  if (title) {
    const matches = rows.filter(
      (row) => titleMatches(row.title, title) || titleMatches(row.body.slice(0, 80), title),
    )
    if (matches.length) return matches[0]
  }
  return rows[0] ?? null
}

/* ------------------------------------------------------------------ */
/*  Mutations                                                          */
/* ------------------------------------------------------------------ */

async function createTask(userId, { title, date, time, color, priority, notes = '' }) {
  const stamp = nowIso()
  const id = uid()
  const finalColor = ensureColor(color, 'slate')
  const finalPriority =
    priority || (finalColor === 'red' || /\b(urgent|asap|important|deadline)\b/i.test(title) ? 'urgent' : 'normal')
  await run(
    `INSERT INTO tasks (id, user_id, title, notes, date, time, color, priority, done, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    id,
    userId,
    title,
    notes,
    plainDate(date),
    time,
    finalColor,
    finalPriority,
    stamp,
    stamp,
  )
  return await one('SELECT * FROM tasks WHERE id = ?', id)
}

async function upsertHighlight(userId, date, color) {
  const stamp = nowIso()
  await run(
    `INSERT INTO highlights (id, user_id, date, color, label, created_at)
     VALUES (?, ?, ?, ?, '', ?)
     ON CONFLICT(user_id, date) DO UPDATE SET color = excluded.color`,
    uid(),
    userId,
    plainDate(date),
    ensureColor(color, 'red'),
    stamp,
  )
  return await one('SELECT * FROM highlights WHERE user_id = ? AND date = ?', userId, plainDate(date))
}

async function addDone(userId, text, date) {
  const id = uid()
  await run(
    'INSERT INTO done_items (id, user_id, text, date, created_at) VALUES (?, ?, ?, ?, ?)',
    id,
    userId,
    text,
    plainDate(date),
    nowIso(),
  )
  return await one('SELECT * FROM done_items WHERE id = ?', id)
}

/* ------------------------------------------------------------------ */
/*  Reply builders                                                     */
/* ------------------------------------------------------------------ */

const bullet = (line) => `• ${line}`

function taskLine(row) {
  const time = formatTime(row.time)
  return bullet(`${time ? `${time} — ` : ''}${row.title}${row.done ? ' (done)' : ''}`)
}

function eventLine(row) {
  return bullet(`${prettyDate(parseISO(row.date))} — ${row.title} · ${cap(row.status)}`)
}

async function answerQuery(ctx) {
  const { userId, message, ref } = ctx
  const text = lower(message)
  const dates = findDates(message, ref)
  const targetDate = dates.length ? dates[0].date : null
  const lines = []
  let title = ''

  if (/\b(password|credential|login|locker)\b/.test(text)) {
    const count = await one('SELECT COUNT(*) AS n FROM credentials WHERE user_id = ?', userId)?.n ?? 0
    const vault = await one('SELECT user_id FROM vaults WHERE user_id = ?', userId)
    return {
      reply: `Your locker holds **${count} ${count === 1 ? 'credential' : 'credentials'}**. For safety I can never read or reveal them — they are decrypted only on your device with your vault PIN${
        vault ? '' : '. Your vault PIN has not been set up yet.'
      }`,
      action: { type: 'query', label: 'Password locker', detail: 'Secrets stay encrypted end-to-end.' },
    }
  }

  if (/\b(pdf|pdfs|document|documents|vault|file|files)\b/.test(text)) {
    const rows = await many(
      'SELECT name, size, created_at FROM pdfs WHERE user_id = ? ORDER BY created_at DESC LIMIT 6',
      userId,
    )
    if (!rows.length) return { reply: 'Your PDF vault is empty. Upload a file from the **PDF Vault** page and I can help you keep track of it.', action: null }
    title = '**Your PDF vault**'
    for (const row of rows) lines.push(bullet(`${row.name} · ${Math.max(1, Math.round(row.size / 1024))} KB`))
    return { reply: `${title}\n${lines.join('\n')}`, action: { type: 'query', label: 'PDF vault', detail: `${rows.length} recent file${rows.length === 1 ? '' : 's'}` } }
  }

  if (/\b(note|notes|jot|memo)\b/.test(text)) {
    const rows = await many(
      'SELECT title, body, updated_at FROM notes WHERE user_id = ? ORDER BY pinned DESC, updated_at DESC LIMIT 6',
      userId,
    )
    if (!rows.length) return { reply: 'No short notes yet. Try **"Note: ask mentor about the scholarship"** and I will save it for you.', action: null }
    for (const row of rows) lines.push(bullet(`${row.title || 'Untitled note'} — ${row.body.slice(0, 70)}${row.body.length > 70 ? '…' : ''}`))
    return { reply: `**Your latest notes**\n${lines.join('\n')}`, action: { type: 'query', label: 'Short notes', detail: `${rows.length} recent notes` } }
  }

  if (/\b(done|finished|completed|progress|wins)\b/.test(text)) {
    const date = targetDate ?? ref
    const rows = await many(
      'SELECT text FROM done_items WHERE user_id = ? AND date = ? ORDER BY created_at DESC LIMIT 8',
      userId,
      plainDate(date),
    )
    if (!rows.length) return { reply: `Nothing logged under **Things I Done** for ${prettyDate(date)} yet. Tell me “I finished …” and I will log it.`, action: null }
    for (const row of rows) lines.push(bullet(row.text))
    return { reply: `**Done on ${prettyDate(date)}**\n${lines.join('\n')}`, action: { type: 'query', label: 'Things I Done', detail: `${rows.length} items` } }
  }

  if (/\b(event|events|applied|application|shortlist|interview)\b/.test(text)) {
    const rows = await many(
      'SELECT * FROM events WHERE user_id = ? AND date >= ? ORDER BY date ASC LIMIT 6',
      userId,
      plainDate(addDays(ref, -1)),
    )
    if (!rows.length) return { reply: 'No events tracked yet. Try **"I applied to HackVerse on Jan 4"** and I will add it to Events Applied.', action: null }
    title = '**Events coming up**'
    for (const row of rows) lines.push(eventLine(row))
    return { reply: `${title}\n${lines.join('\n')}`, action: { type: 'query', label: 'Events Applied', detail: `${rows.length} upcoming` } }
  }

  if (targetDate && /\b(on|for|at|schedule|have|what)\b/.test(text)) {
    const tasks = await many(
      'SELECT * FROM tasks WHERE user_id = ? AND date = ? ORDER BY COALESCE(time, \'99:99\') ASC',
      userId,
      plainDate(targetDate),
    )
    const events = await many('SELECT * FROM events WHERE user_id = ? AND date = ?', userId, plainDate(targetDate))
    const highlight = await one('SELECT * FROM highlights WHERE user_id = ? AND date = ?', userId, plainDate(targetDate))
    if (!tasks.length && !events.length && !highlight) {
      return { reply: `**${prettyDate(targetDate)}** is clear — nothing scheduled. Want me to add something?`, action: null }
    }
    const parts = [`**${prettyDate(targetDate)}**`]
    if (highlight) parts.push(`Highlighted in ${highlight.color}${highlight.label ? ` · ${highlight.label}` : ''}`)
    if (tasks.length) parts.push(tasks.map(taskLine).join('\n'))
    if (events.length) parts.push(events.map(eventLine).join('\n'))
    return { reply: parts.join('\n'), action: { type: 'query', label: 'Day overview', detail: prettyDate(targetDate) } }
  }

  // Default: upcoming week
  const end = addDays(ref, 7)
  const tasks = await many(
    `SELECT * FROM tasks WHERE user_id = ? AND done = 0 AND date BETWEEN ? AND ?
     ORDER BY date ASC, COALESCE(time, '99:99') ASC LIMIT 8`,
    userId,
    plainDate(ref),
    plainDate(end),
  )
  const events = await many(
    'SELECT * FROM events WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date ASC LIMIT 5',
    userId,
    plainDate(ref),
    plainDate(end),
  )
  const highlightCount =
    await one('SELECT COUNT(*) AS n FROM highlights WHERE user_id = ? AND date BETWEEN ? AND ?', userId, plainDate(ref), plainDate(end))
      ?.n ?? 0
  if (!tasks.length && !events.length) {
    return {
      reply: 'Your next 7 days are **wide open**. Tell me what you would like to schedule — for example **“Schedule hackathon PPT submission on Dec 18 and highlight it in red”**.',
      action: { type: 'query', label: 'Week overview', detail: 'No items yet' },
    }
  }
  const parts = ['**Your next 7 days**']
  for (const row of tasks) parts.push(bullet(`${prettyDate(parseISO(row.date))}${row.time ? ` · ${formatTime(row.time)}` : ''} — ${row.title}`))
  if (events.length) parts.push(events.map(eventLine).join('\n'))
  if (highlightCount) parts.push(`${highlightCount} highlighted ${highlightCount === 1 ? 'day' : 'days'} this week.`)
  return {
    reply: parts.join('\n'),
    action: { type: 'query', label: 'Week overview', detail: `${tasks.length} task${tasks.length === 1 ? '' : 's'} · ${events.length} event${events.length === 1 ? '' : 's'}` },
  }
}

/* ------------------------------------------------------------------ */
/*  Intent execution                                                   */
/* ------------------------------------------------------------------ */

const QUERY_START =
  /^(what|which|show|list|tell me|how many|do i have|does|when is|when's|whens|any|give me|summarise|summarize|what's|whats|where is)\b/

export async function runAssistant({ userId, message, localDate }) {
  const ref = todayFrom(localDate)
  const text = clean(message)
  const t = lower(text)
  const ctx = { userId, message: text, ref, localDate: plainDate(ref) }
  const dates = findDates(text, ref)
  const timeInfo = parseTime(text)
  const isQuery =
    QUERY_START.test(t) ||
    /\b(coming up|upcoming|my agenda|my schedule|overview|summary|what do i have|anything scheduled)\b/.test(t)

  if (!text) return { reply: 'Tell me what you would like to do — schedule a task, move one, highlight a date, or ask about your week.', action: null }

  if (isQuery) return await answerQuery(ctx)

  /* ---------------- highlight ---------------- */
  const mentionsHighlight = /\b(highlight|unhighlight|colour|color)\b/.test(t)
  const otherAction = /\b(schedule|add|create|remind|task|submit|submission|meeting|call|appointment|event|note|applied|move|reschedule|complete|delete)\b/.test(t)
  const colorMark = /\b(mark|colour|color)\b.*\b(red|purple|violet|green|amber|yellow|blue|grey|gray)\b/.test(t)
  const highlightIntent =
    (mentionsHighlight || colorMark) &&
    (!otherAction ||
      /^(please\s+)?(highlight|unhighlight|colour|color|remove|clear|mark)\b/.test(t))
  if (highlightIntent && dates.length) {
    const date = dates[0].date
    const wantsRemove =
      /\b(remove|clear|delete|unhighlight|no highlight|without)\b/.test(t) || /\bno\b/.test(t) && /\bhighlight\b/.test(t)
    if (wantsRemove) {
      await run('DELETE FROM highlights WHERE user_id = ? AND date = ?', userId, plainDate(date))
      return {
        reply: `Removed the highlight from **${prettyDate(date)}**.`,
        action: { type: 'highlight.removed', label: 'Highlight cleared', detail: prettyDate(date) },
      }
    }
    const color = colorFrom(text) ?? 'red'
    await upsertHighlight(userId, date, color)
    return {
      reply: `Highlighted **${prettyDate(date)}** in **${color}**. It will glow on your calendar.`,
      action: { type: 'highlight.set', label: 'Date highlighted', detail: prettyDate(date), date: plainDate(date), color },
    }
  }

  /* ---------------- create event / application ---------------- */
  const addEventIntent =
    /\b(i\s+)?(applied|applying|apply|application)\b/.test(t) ||
    /\b(shortlisted|interview scheduled|interview)\b/.test(t) ||
    /^(add|track|log|new)\s+(an?\s+)?event\b/.test(t)
  if (addEventIntent && !/\b(task|schedule)\b/.test(t)) {
    const date = dates[0]?.date ?? ref
    let titleSource = text
      .replace(/^(add|track|log|new)\s+(an?\s+)?event\s*(for|about)?\s*/i, '')
      .replace(/^(i\s+)?(applied|applying|apply)(\s+to|\s+for)?\s*/i, '')
      .replace(/^(i\s+was\s+)?(shortlisted|interview scheduled)(\s+for|\s+at)?\s*/i, '')
    titleSource = titleSource
      .replace(/\b(shortlisted|shortlist|interview(?:ing|ed)?|applied|application|registered|selected|accepted|rejected|declined|upcoming)\b/gi, ' ')
      .replace(/\bstatus\b.*$/i, ' ')
    const parsedTitle = extractTitle(titleSource, dates[0]?.raw, timeInfo.raw, false)
      .replace(/[\s,;:|/–—-]*\b(on|at|for|in|to|from)\b[\s,;:|/–—-]*$/i, ' ')
      .replace(/[\s,;:|/–—-]+$/g, '')
      .trim()
    const title = cap(parsedTitle || 'New application')
    const status = statusFrom(text)
    const stamp = nowIso()
    const id = uid()
    await run(
      `INSERT INTO events (id, user_id, title, org, date, status, notes, color, created_at, updated_at)
       VALUES (?, ?, ?, '', ?, ?, '', ?, ?, ?)`,
      id,
      userId,
      title,
      plainDate(date),
      status,
      status === 'shortlisted' || status === 'interview' ? 'violet' : 'violet',
      stamp,
      stamp,
    )
    return {
      reply: `Tracked **${title}** under **Events Applied** — ${prettyDate(date)}, status **${cap(status)}**.`,
      action: { type: 'event.created', label: 'Event added', detail: `${title} · ${cap(status)}`, date: plainDate(date), color: 'violet' },
    }
  }

  /* ---------------- note ---------------- */
  if (/^(note|remember|jot|save note|write down)\b/i.test(text) || /^add (a )?note\b/i.test(t)) {
    const body = text
      .replace(/^(note|remember|jot down|jot|save note|write down|add a note|add note)\s*[:\-–]?\s*/i, '')
      .trim()
    if (!body) return { reply: 'What should I note down?', action: null }
    const stamp = nowIso()
    const id = uid()
    await run(
      'INSERT INTO notes (id, user_id, title, body, color, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)',
      id,
      userId,
      cap(body.slice(0, 52)),
      body,
      'amber',
      stamp,
      stamp,
    )
    return {
      reply: `Saved to **Short Notes**: “${body.length > 140 ? body.slice(0, 140) + '…' : body}”`,
      action: { type: 'note.created', label: 'Note saved', detail: body.slice(0, 60) },
    }
  }

  /* ---------------- move / reschedule ---------------- */
  if (/\b(move|reschedule|shift|postpone|push)\b/.test(t)) {
    const toIndex = t.lastIndexOf(' to ')
    const targetCandidates = toIndex >= 0 ? findDates(text.slice(toIndex + 4), ref) : []
    const target = targetCandidates[0]?.date ?? dates[dates.length - 1]?.date
    if (!target) {
      return { reply: 'Sure — which date should I move it to? For example **“Move my Friday task to next Tuesday”**.', action: null }
    }
    const weekdayMatch = t.match(/my\s+([a-z]+)\s+(?:task|meeting|reminder)/)
    const sourceWeekday = weekdayMatch ? WEEKDAYS[weekdayMatch[1]] : undefined
    const quoted = text.match(/["“']([^"”']{2,80})["”']/)
    let title = quoted?.[1]
    if (!title) {
      const moveMatch = text.match(/\b(?:move|reschedule|shift|postpone|push)\s+(?:my|the|a|an)?\s*(.+?)\s+(?:task|meeting|reminder|event)?\s+to\b/i)
      if (moveMatch) {
        title = extractTitle(moveMatch[1], null, null, false)
        if (/^(task|meeting|reminder|event)$/i.test(title)) title = ''
      }
    }
    const isEvent = /\bevent\b/.test(t)
    if (isEvent) {
      const event = await findEvent(userId, ref, { title, date: undefined })
      if (!event) return { reply: 'I could not find a tracked event to move. Check **Events Applied** and use Edit if it is a new one.', action: null }
      await run('UPDATE events SET date = ?, updated_at = ? WHERE id = ? AND user_id = ?', plainDate(target), nowIso(), event.id, userId)
      return {
        reply: `Moved **${event.title}** to **${prettyDate(target)}**.`,
        action: { type: 'event.updated', label: 'Event rescheduled', detail: `${event.title} → ${prettyDate(target)}`, date: plainDate(target), color: 'violet' },
      }
    }
    const task = await findTask(userId, ref, {
      title: title && !/^(my|the|it|that|this)$/i.test(title) ? title : undefined,
      weekday: sourceWeekday,
    })
    if (!task) {
      return {
        reply: 'I could not find a matching open task. Try naming it, like **“Move “PPT design” to next Tuesday”**, or check the calendar for the exact title.',
        action: null,
      }
    }
    await run('UPDATE tasks SET date = ?, updated_at = ? WHERE id = ? AND user_id = ?', plainDate(target), nowIso(), task.id, userId)
    return {
      reply: `Moved **${task.title}** from ${prettyDate(parseISO(task.date))} to **${prettyDate(target)}**.`,
      action: { type: 'task.updated', label: 'Task rescheduled', detail: `${task.title} → ${prettyDate(target)}`, date: plainDate(target), color: task.color },
    }
  }

  /* ---------------- delete ---------------- */
  if (/\b(delete|remove|cancel|discard)\b/.test(t)) {
    const targetDate = dates[0]?.date
    const quoted = text.match(/["“']([^"”']{2,80})["”']/)
    const withoutCommand = text.replace(/^.*?\b(delete|remove|cancel|discard)\b\s*/i, '')
    const title = quoted?.[1] ?? extractTitle(withoutCommand, dates[0]?.raw, timeInfo.raw, false)
    if (/\bnote\b/.test(t)) {
      const note = await findNote(userId, title.replace(/\bnote\b/gi, '').trim())
      if (!note) return { reply: 'I could not find a matching note to delete.', action: null }
      await run('DELETE FROM notes WHERE id = ? AND user_id = ?', note.id, userId)
      return { reply: `Deleted the note **${note.title || 'Untitled note'}**.`, action: { type: 'note.deleted', label: 'Note deleted', detail: note.title || 'Untitled note' } }
    }
    if (/\bevent\b/.test(t)) {
      const event = await findEvent(userId, ref, { title: title.replace(/\bevent\b/gi, '').trim(), date: targetDate })
      if (!event) return { reply: 'I could not find a matching event to delete.', action: null }
      await run('DELETE FROM events WHERE id = ? AND user_id = ?', event.id, userId)
      return { reply: `Deleted **${event.title}** from Events Applied.`, action: { type: 'event.deleted', label: 'Event deleted', detail: event.title } }
    }
    const task = await findTask(userId, ref, { title, date: targetDate })
    if (!task) return { reply: 'I could not find a matching task. Name it in quotes for an exact match, for example **“Delete “Gym””**.', action: null }
    await run('DELETE FROM tasks WHERE id = ? AND user_id = ?', task.id, userId)
    return {
      reply: `Deleted **${task.title}** from ${prettyDate(parseISO(task.date))}.`,
      action: { type: 'task.deleted', label: 'Task deleted', detail: task.title },
    }
  }

  /* ---------------- complete / log done ---------------- */
  if (/\b(complete|completed|finish|finished|done|mark)\b/.test(t)) {
    const task = await findTask(userId, ref, { title: extractTitle(text, dates[0]?.raw, null, true), date: dates[0]?.date })
    if (task && /\b(task|mark|complete|finish)\b/.test(t)) {
      await run('UPDATE tasks SET done = 1, updated_at = ? WHERE id = ? AND user_id = ?', nowIso(), task.id, userId)
      await addDone(userId, task.title, parseISO(task.date))
      return {
        reply: `Marked **${task.title}** as done — I also logged it under **Things I Done** for ${prettyDate(parseISO(task.date))}.`,
        action: { type: 'task.completed', label: 'Task completed', detail: task.title, date: task.date, color: 'green' },
      }
    }
    const doneText = extractTitle(
      text.replace(/^(i\s+)?(just\s+)?(finished|completed|did|done with|wrapped up)\s*/i, ''),
      dates[0]?.raw,
      timeInfo.raw,
      false,
    )
    if (!doneText || doneText === 'Untitled task') {
      return { reply: 'What did you finish? Try **“I finished the design review”**.', action: null }
    }
    await addDone(userId, cap(doneText), dates[0]?.date ?? ref)
    return {
      reply: `Nice work — logged **${cap(doneText)}** under **Things I Done**.`,
      action: { type: 'done.created', label: 'Progress logged', detail: cap(doneText), color: 'green' },
    }
  }

  /* ---------------- create task (default action) ---------------- */
  if (
    dates.length ||
    /\b(schedule|remind|task|submit|submission|meeting|call|deadline|ppt|presentation|exam|class|gym|birthday|interview|pay|buy|send|book|prepare)\b/.test(t) ||
    /\b(add|create|new|set|put)\b/.test(t)
  ) {
    const date = dates[0]?.date ?? ref
    const color = colorFrom(text) ?? (dates.length ? 'red' : 'slate')
    const title = extractTitle(text, dates[0]?.raw, timeInfo.raw)
    const wantsHighlight = /\bhighlight\b/.test(t) && !/\b(remove|clear|no)\b/.test(t)
    const task = await createTask(userId, {
      title,
      date,
      time: timeInfo.time,
      color,
      notes: '',
    })
    if (wantsHighlight) await upsertHighlight(userId, date, color)
    const when = `${prettyDate(date)}${timeInfo.time ? ` at ${formatTime(timeInfo.time)}` : ''}`
    return {
      reply: `Done — scheduled **${title}** for **${when}**${wantsHighlight ? ` and highlighted the date in **${color}**` : ''}.`,
      action: { type: 'task.created', label: 'Task scheduled', detail: `${title} · ${when}`, date: plainDate(date), time: timeInfo.time, color },
    }
  }

  return {
    reply:
      'I can schedule tasks, move them, highlight dates, track applications, save notes, and answer questions about your data. Try:\n' +
      bullet('“Schedule hackathon PPT submission on Dec 18 and highlight it in red”') +
      '\n' +
      bullet('“Move my Friday task to next Tuesday”') +
      '\n' +
      bullet('“What events do I have coming up?”'),
    action: null,
  }
}

/* ------------------------------------------------------------------ */
/*  Optional LLM fallback (only used for unanswered questions)         */
/* ------------------------------------------------------------------ */

export async function llmAnswer(message, summary) {
  if (process.env.AI_LLM_ENABLED !== 'true' || !process.env.OPENAI_API_KEY) return null
  try {
    const response = await fetch(`${process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1'}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        temperature: 0.2,
        max_tokens: 320,
        messages: [
          {
            role: 'system',
            content:
              'You are Gamma, a concise personal productivity assistant. Answer only from the provided workspace summary. Never invent events. Never reveal passwords. Keep replies under 80 words and use short bullet lines.',
          },
          { role: 'user', content: `Workspace summary:\n${summary}\n\nQuestion: ${message}` },
        ],
      }),
      signal: AbortSignal.timeout(12000),
    })
    if (!response.ok) return null
    const data = await response.json()
    return data?.choices?.[0]?.message?.content?.trim() || null
  } catch {
    return null
  }
}

export async function workspaceSummary(userId, ref) {
  const tasks = await many(
    'SELECT title, date, time FROM tasks WHERE user_id = ? AND date >= ? ORDER BY date ASC LIMIT 12',
    userId,
    plainDate(addDays(ref, -1)),
  )
  const events = await many(
    'SELECT title, date, status FROM events WHERE user_id = ? ORDER BY date ASC LIMIT 8',
    userId,
  )
  return [
    `Today: ${prettyDate(ref)}`,
    `Upcoming tasks: ${tasks.map((row) => `${row.date} ${row.title}`).join('; ') || 'none'}`,
    `Events: ${events.map((row) => `${row.date} ${row.title} (${row.status})`).join('; ') || 'none'}`,
  ].join('\n')
}
