/**
 * Gamma end-to-end smoke test.
 * Usage: node scripts/smoke.mjs [baseUrl]
 * Creates throwaway accounts, exercises auth, isolation, AI commands,
 * encrypted PDF upload + public share links, then cleans up.
 */
import assert from 'node:assert/strict'
import { format } from 'date-fns'

const base = process.argv[2] || 'http://127.0.0.1:8787'
const stamp = Date.now()
const password = 'gamma-test-pass-123'

let passed = 0
const ok = (label) => {
  passed += 1
  console.log(`  ✓ ${label}`)
}

const LOCAL_BASE = /^(https?:\/\/)?(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(base)
const BROWSER_ORIGIN = process.env.SMOKE_ORIGIN || (LOCAL_BASE ? 'http://localhost:5173' : base)

async function call(path, { method = 'GET', cookie, body, form, raw = false } = {}) {
  const headers = { Origin: BROWSER_ORIGIN }
  if (cookie) headers.Cookie = cookie
  let payload
  if (form) {
    payload = form
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  const response = await fetch(base + path, { method, headers, body: payload, redirect: 'manual' })
  const setCookie = response.headers.get('set-cookie')
  const nextCookie = setCookie ? setCookie.split(';')[0] : cookie
  if (raw) return { response, cookie: nextCookie }
  const text = await response.text()
  let json = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = { raw: text }
  }
  return { status: response.status, json, cookie: nextCookie, headers: response.headers }
}

async function signup(name, email) {
  const result = await call('/api/auth/signup', { method: 'POST', body: { name, email, password } })
  assert.equal(result.status, 201, `signup ${email} failed: ${JSON.stringify(result.json)}`)
  assert.ok(result.cookie, 'expected a session cookie')
  return result
}

const aliceEmail = `smoke-alice-${stamp}@gamma.local`
const bobEmail = `smoke-bob-${stamp}@gamma.local`
const today = new Date()
const friday = (() => {
  const d = new Date(today)
  d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7))
  return format(d, 'yyyy-MM-dd')
})()

console.log(`\nGamma smoke test → ${base}\n`)

let health = null
for (let attempt = 0; attempt < 40; attempt += 1) {
  try {
    health = await call('/api/health')
    if (health.status === 200) break
  } catch {
    /* server still booting */
  }
  await new Promise((resolve) => setTimeout(resolve, 250))
}
assert.equal(health?.status, 200, 'API did not become ready')
ok('health endpoint')

const alice = await signup('Alice Smoke', aliceEmail)
const aliceCookie = alice.cookie
ok('sign-up + session cookie')

const me = await call('/api/auth/me', { cookie: aliceCookie })
assert.equal(me.json.user.email, aliceEmail)
ok('session restore (/me)')

const empty = await call('/api/workspace', { cookie: aliceCookie })
assert.equal(empty.json.tasks.length, 0)
assert.equal(empty.json.credentials.length, 0)
ok('fresh workspace is empty')

const task = await call('/api/workspace/tasks', {
  method: 'POST',
  cookie: aliceCookie,
  body: { title: 'Friday design review', date: friday, time: '11:00', color: 'blue' },
})
assert.equal(task.status, 201)
ok('create task')

const chat1 = await call('/api/chat', {
  method: 'POST',
  cookie: aliceCookie,
  body: { message: 'Schedule hackathon PPT submission on Dec 18 and highlight it in red', localDate: format(today, 'yyyy-MM-dd') },
})
assert.equal(chat1.status, 201, JSON.stringify(chat1.json))
assert.equal(chat1.json.action.type, 'task.created')
assert.match(chat1.json.reply, /hackathon/i)
ok('AI: schedule task + red highlight')

let workspace = await call('/api/workspace', { cookie: aliceCookie })
const created = workspace.json.tasks.find((t) => /hackathon/i.test(t.title))
assert.ok(created, 'task should exist after AI command')
assert.equal(created.date, '2026-12-18')
assert.ok(workspace.json.highlights.some((h) => h.date === '2026-12-18' && h.color === 'red'))
ok('AI changes persisted to the calendar')

const chat2 = await call('/api/chat', {
  method: 'POST',
  cookie: aliceCookie,
  body: { message: 'Move my Friday task to next Tuesday', localDate: format(today, 'yyyy-MM-dd') },
})
assert.equal(chat2.json.action.type, 'task.updated', JSON.stringify(chat2.json))
ok('AI: reschedule Friday → next Tuesday')

const chat3 = await call('/api/chat', {
  method: 'POST',
  cookie: aliceCookie,
  body: { message: 'Highlight Dec 11 in purple', localDate: format(today, 'yyyy-MM-dd') },
})
assert.equal(chat3.json.action.type, 'highlight.set', JSON.stringify(chat3.json))
ok('AI: highlight a date in purple')

const chat4 = await call('/api/chat', {
  method: 'POST',
  cookie: aliceCookie,
  body: { message: 'I applied to HackVerse on Jan 4, shortlisted', localDate: format(today, 'yyyy-MM-dd') },
})
assert.equal(chat4.json.action.type, 'event.created', JSON.stringify(chat4.json))
workspace = await call('/api/workspace', { cookie: aliceCookie })
assert.ok(workspace.json.events.some((e) => /HackVerse/i.test(e.title) && e.status === 'shortlisted'))
ok('AI: track application + status')

const chat5 = await call('/api/chat', {
  method: 'POST',
  cookie: aliceCookie,
  body: { message: 'What events do I have coming up?', localDate: format(today, 'yyyy-MM-dd') },
})
assert.equal(chat5.json.action.type, 'query')
assert.match(chat5.json.reply, /HackVerse/i)
ok('AI: query upcoming events')

const chat6 = await call('/api/chat', {
  method: 'POST',
  cookie: aliceCookie,
  body: { message: 'Note: ask mentor about the scholarship', localDate: format(today, 'yyyy-MM-dd') },
})
assert.equal(chat6.json.action.type, 'note.created', JSON.stringify(chat6.json))
ok('AI: save short note')

// Minimal but valid-enough PDF payload.
const pdfBytes = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF',
  'latin1',
)
const form = new FormData()
form.append('file', new Blob([pdfBytes], { type: 'application/pdf' }), 'offer-letter.pdf')
const upload = await call('/api/pdfs', { method: 'POST', cookie: aliceCookie, form })
assert.equal(upload.status, 201, JSON.stringify(upload.json))
ok('upload encrypted PDF')

const pdfId = upload.json.pdf.id
const preview = await call(`/api/pdfs/${pdfId}/file`, { cookie: aliceCookie, raw: true })
assert.equal(preview.response.status, 200)
const previewBytes = Buffer.from(await preview.response.arrayBuffer())
assert.equal(previewBytes.subarray(0, 5).toString(), '%PDF-')
ok('authenticated PDF preview decrypts correctly')

const share = await call(`/api/pdfs/${pdfId}/share`, { method: 'POST', cookie: aliceCookie })
assert.equal(share.status, 201)
const publicPdf = await call(share.json.path, { raw: true })
assert.equal(publicPdf.response.status, 200)
assert.equal(Buffer.from(await publicPdf.response.arrayBuffer()).subarray(0, 5).toString(), '%PDF-')
ok('public expiring share link')

const vault = await call('/api/vault', { cookie: aliceCookie })
assert.equal(vault.json.exists, false)
const salt = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64')
const verifier = `${Buffer.alloc(12, 7).toString('base64')}:${Buffer.alloc(32, 9).toString('base64')}`
const init = await call('/api/vault/init', {
  method: 'POST',
  cookie: aliceCookie,
  body: { salt, verifier, iterations: 210000 },
})
assert.equal(init.status, 201, JSON.stringify(init.json))
const blob = `${Buffer.alloc(12, 3).toString('base64')}:${Buffer.alloc(48, 5).toString('base64')}`
const cred = await call('/api/credentials', { method: 'POST', cookie: aliceCookie, body: { label: 'GitHub', blob } })
assert.equal(cred.status, 201, JSON.stringify(cred.json))
const creds = await call('/api/workspace', { cookie: aliceCookie })
assert.equal(creds.json.credentials[0].blob, blob)
ok('vault metadata + opaque credential ciphertext')

const bob = await signup('Bob Smoke', bobEmail)
const bobCookie = bob.cookie
const bobWorkspace = await call('/api/workspace', { cookie: bobCookie })
assert.equal(bobWorkspace.json.tasks.length, 0)
assert.equal(bobWorkspace.json.events.length, 0)
assert.equal(bobWorkspace.json.credentials.length, 0)
ok('second user sees zero data (isolation)')

const crossPdf = await call(`/api/pdfs/${pdfId}/file`, { cookie: bobCookie, raw: true })
assert.equal(crossPdf.response.status, 404)
ok("cross-user PDF access blocked")

const search = await call('/api/workspace/search?q=hack', { cookie: aliceCookie })
assert.ok(search.json.results.length > 0)
ok('global search')

const unauth = await call('/api/workspace')
assert.equal(unauth.status, 401)
ok('unauthenticated workspace blocked')

// Cleanup.
const delPdf = await call(`/api/pdfs/${pdfId}`, { method: 'DELETE', cookie: aliceCookie })
assert.equal(delPdf.status, 200)
await call('/api/auth/me', { method: 'DELETE', cookie: aliceCookie, body: { password } })
await call('/api/auth/me', { method: 'DELETE', cookie: bobCookie, body: { password } })
ok('cleanup test accounts')

console.log(`\nAll ${passed} checks passed ✓\n`)
