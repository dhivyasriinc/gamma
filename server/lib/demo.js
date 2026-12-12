import { format, startOfDay } from 'date-fns'
import { many, nowIso, run, uid } from '../db.js'

const day = (offset) => format(new Date(Date.now() + offset * 24 * 60 * 60 * 1000), 'yyyy-MM-dd')

/**
 * Seeds a friendly starter workspace for brand-new / demo accounts.
 * Deliberately leaves credentials empty — those must be created under the
 * user's own vault PIN.
 */
export async function seedWorkspace(userId) {
  const stamp = nowIso()
  const today = startOfDay(new Date())

  const tasks = [
    ['Finish Gamma dashboard polish', 0, '10:30', 'red', 'urgent'],
    ['Hackathon PPT submission', 7, '18:00', 'red', 'urgent'],
    ['Team sync with design crew', 0, '15:00', 'blue', 'normal'],
    ['Apply for the Grace Hopper scholarship', 3, null, 'violet', 'high'],
    ['Renew library books', 1, null, 'amber', 'normal'],
    ['Gym — leg day', 2, '07:00', 'green', 'normal'],
  ]
  for (const [title, offset, time, color, priority] of tasks) {
    await run(
      `INSERT INTO tasks (id, user_id, title, notes, date, time, color, priority, done, created_at, updated_at)
       VALUES (?, ?, ?, '', ?, ?, ?, ?, 0, ?, ?)`,
      uid(),
      userId,
      title,
      format(new Date(today.getTime() + offset * 86400000), 'yyyy-MM-dd'),
      time,
      color,
      priority,
      stamp,
      stamp,
    )
  }

  const highlights = [
    [0, 'red', 'Focus day'],
    [7, 'red', 'Hackathon deadline'],
    [3, 'violet', 'Scholarship'],
    [2, 'green', 'Gym streak'],
  ]
  for (const [offset, color, label] of highlights) {
    await run(
      `INSERT INTO highlights (id, user_id, date, color, label, created_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, date) DO NOTHING`,
      uid(),
      userId,
      format(new Date(today.getTime() + offset * 86400000), 'yyyy-MM-dd'),
      color,
      label,
      stamp,
    )
  }

  const done = [
    'Shipped the responsive calendar grid',
    'Reviewed two scholarship essays',
    'Cleared the inbox',
    'Morning walk + 8k steps',
  ]
  for (const [index, text] of done.entries()) {
    await run(
      'INSERT INTO done_items (id, user_id, text, date, created_at) VALUES (?, ?, ?, ?, ?)',
      uid(),
      userId,
      text,
      day(index === 0 ? 0 : -1),
      stamp,
    )
  }

  const events = [
    ['HackVerse 2026', 'HackVerse', 5, 'shortlisted', 'Submission deck is due on the 18th.', 'violet'],
    ['Google Girl Hackathon', 'Google', 12, 'applied', 'Team of 4 — waiting for the shortlist.', 'violet'],
    ['Design Fellowship', 'Awwwards', -4, 'interview', 'Interview panel went well.', 'green'],
    ['Summer Internship', 'Atlassian', 2, 'upcoming', 'Take-home assignment window opens.', 'amber'],
  ]
  for (const [title, org, offset, status, notes, color] of events) {
    await run(
      `INSERT INTO events (id, user_id, title, org, date, status, notes, color, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      uid(),
      userId,
      title,
      org,
      format(new Date(today.getTime() + offset * 86400000), 'yyyy-MM-dd'),
      status,
      notes,
      color,
      stamp,
      stamp,
    )
  }

  const notes = [
    ['Scholarship checklist', 'Transcript, two recommendation letters, portfolio PDF. Ask Prof. Meera for the letter by Friday.', 'amber', 1],
    ['Hackathon pitch', 'Lead with the problem. Demo the AI calendar command in under 90 seconds.', 'violet', 0],
    ['Books to read', '• Designing Data-Intensive Applications\n• The Creative Act\n• Atomic Habits', 'green', 0],
  ]
  for (const [title, body, color, pinned] of notes) {
    await run(
      'INSERT INTO notes (id, user_id, title, body, color, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      uid(),
      userId,
      title,
      body,
      color,
      pinned,
      stamp,
      stamp,
    )
  }
}

export async function countUserData(userId) {
  const taskCount = (await many('SELECT id FROM tasks WHERE user_id = ?', userId)).length
  return taskCount
}
