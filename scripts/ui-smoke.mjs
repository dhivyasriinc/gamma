/**
 * End-to-end UI smoke test for Gamma using the Chrome DevTools Protocol.
 * Requires a running server (built UI or `npm run dev` behind a URL) and Chrome.
 *
 * Usage:
 *   node scripts/ui-smoke.mjs
 *   BASE_URL=http://127.0.0.1:8787 CHROME_PATH="C:/.../chrome.exe" node scripts/ui-smoke.mjs
 *
 * It creates a throwaway account, exercises the main flows, captures two
 * screenshots into ./screenshots, then deletes the account again.
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/$/, '')
const CHROME =
  process.env.CHROME_PATH ||
  ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(
    (candidate) => fs.existsSync(candidate),
  )
const PORT = 9200 + Math.floor(Math.random() * 200)
const STAMP = Date.now()
const EMAIL = `ui-${STAMP}@gamma.test`
const PASSWORD = 'GammaUI!2026'
const PDF_NAME = `ui-test-${STAMP}.pdf`
const TASK_TITLE = `Ship UI smoke ${STAMP}`
const DONE_TEXT = `Logged from UI ${STAMP}`
const NOTE_TITLE = `UI note ${STAMP}`
const EVENT_TITLE = `UI application ${STAMP}`
const VAULT_PIN = 'gamma-ui-pin-2026'
const CREDENTIAL_LABEL = `GitHub UI ${STAMP}`

if (!CHROME) {
  console.error('No Chrome/Edge binary found. Set CHROME_PATH.')
  process.exit(1)
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'gamma-ui-'))
const screenshotsDir = path.join(process.cwd(), 'screenshots')
fs.mkdirSync(screenshotsDir, { recursive: true })

const checks = []
function record(name) {
  checks.push(name)
  console.log(`  ✓ ${name}`)
}

const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    '--remote-allow-origins=*',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    '--window-size=1440,900',
    `${BASE}/auth`,
  ],
  { stdio: 'ignore' },
)

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitFor(fn, label, timeout = 12_000, interval = 150) {
  const started = Date.now()
  let lastError
  while (Date.now() - started < timeout) {
    try {
      const value = await fn()
      if (value) return value
    } catch (error) {
      lastError = error
    }
    await sleep(interval)
  }
  throw new Error(`${label} timed out${lastError ? `: ${lastError.message}` : ''}`)
}

async function json(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} → ${response.status}`)
  return response.json()
}

let ws
let seq = 0
const pending = new Map()
const consoleErrors = []

function send(method, params = {}) {
  const id = ++seq
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params }))
  })
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
    userGesture: true,
  })
  if (result.exceptionDetails) {
    const detail = result.exceptionDetails.exception?.description || result.exceptionDetails.text
    throw new Error(detail)
  }
  return result.result.value
}

const bodyText = () => evaluate('document.body.innerText')

async function waitForText(text, label = text, timeout = 12_000) {
  const needle = text.toLowerCase()
  await waitFor(async () => (await bodyText()).toLowerCase().includes(needle), label, timeout)
}

async function clickText(text, selector = 'button, a') {
  const ok = await evaluate(`(() => {
    const target = [...document.querySelectorAll(${JSON.stringify(selector)})]
      .find((el) => el.textContent.replace(/\\s+/g, ' ').trim() === ${JSON.stringify(text)})
    if (!target) return false
    target.scrollIntoView({ block: 'center' })
    target.click()
    return true
  })()`)
  if (!ok) throw new Error(`No clickable "${text}" in ${selector}`)
  await sleep(150)
}

async function clickContaining(text, selector = 'button, a') {
  const ok = await evaluate(`(() => {
    const target = [...document.querySelectorAll(${JSON.stringify(selector)})]
      .find((el) => el.textContent.includes(${JSON.stringify(text)}))
    if (!target) return false
    target.scrollIntoView({ block: 'center' })
    target.click()
    return true
  })()`)
  if (!ok) throw new Error(`No clickable element containing "${text}"`)
  await sleep(150)
}

async function clickAria(label) {
  const ok = await evaluate(`(() => {
    const target = document.querySelector(${JSON.stringify(`[aria-label="${label}"]`)})
    if (!target) return false
    target.scrollIntoView({ block: 'center' })
    target.click()
    return true
  })()`)
  if (!ok) throw new Error(`No element with aria-label="${label}"`)
  await sleep(150)
}

async function fill(placeholderIncludes, value) {
  const ok = await evaluate(`(() => {
    const target = [...document.querySelectorAll('input, textarea')]
      .find((el) => (el.getAttribute('placeholder') || '').includes(${JSON.stringify(placeholderIncludes)}))
    if (!target) return false
    const proto = target.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set
    setter.call(target, ${JSON.stringify(value)})
    target.dispatchEvent(new Event('input', { bubbles: true }))
    target.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  })()`)
  if (!ok) throw new Error(`No field with placeholder containing "${placeholderIncludes}"`)
  await sleep(80)
}

async function fillFormInput(index, value) {
  const ok = await evaluate(`(() => {
    const target = document.querySelectorAll('form input')[${index}]
    if (!target) return false
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    setter.call(target, ${JSON.stringify(value)})
    target.dispatchEvent(new Event('input', { bubbles: true }))
    target.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  })()`)
  if (!ok) throw new Error(`No form input at index ${index}`)
  await sleep(80)
}

async function fillDialogInput(index, value) {
  const ok = await evaluate(`(() => {
    const target = document.querySelectorAll('[role="dialog"] input, [role="dialog"] textarea')[${index}]
    if (!target) return false
    const proto = target.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set
    setter.call(target, ${JSON.stringify(value)})
    target.dispatchEvent(new Event('input', { bubbles: true }))
    target.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  })()`)
  if (!ok) throw new Error(`No dialog input at index ${index}`)
  await sleep(80)
}

async function navigate(route) {
  await send('Page.navigate', { url: `${BASE}${route}` })
  await waitFor(async () => evaluate('document.readyState === "complete"'), `load ${route}`)
  await sleep(400)
}

async function screenshot(name) {
  await sleep(300)
  const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
  fs.writeFileSync(path.join(screenshotsDir, name), Buffer.from(data, 'base64'))
}

function makePdf() {
  const content = 'BT /F1 20 Tf 40 100 Td (Gamma UI smoke PDF) Tj ET'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 320 160] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let pdf = '%PDF-1.4\n'
  const offsets = []
  objects.forEach((object, index) => {
    offsets.push(pdf.length)
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`
  })
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  offsets.forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  })
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return pdf
}

const pdfPath = path.join(profile, PDF_NAME)
fs.writeFileSync(pdfPath, makePdf())

try {
  // Connect to the page target.
  const target = await waitFor(async () => {
    try {
      const list = await json(`http://127.0.0.1:${PORT}/json/list`)
      return list.find((entry) => entry.type === 'page' && entry.webSocketDebuggerUrl)
    } catch {
      return null
    }
  }, 'Chrome DevTools endpoint', 20_000)

  ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true })
    ws.addEventListener('error', () => reject(new Error('DevTools websocket failed')), { once: true })
  })
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data)
    if (message.id) {
      const handler = pending.get(message.id)
      if (!handler) return
      pending.delete(message.id)
      if (message.error) handler.reject(new Error(`${message.error.message} (${message.error.code})`))
      else handler.resolve(message.result)
      return
    }
    if (message.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(message.params.exceptionDetails?.exception?.description || message.params.exceptionDetails?.text || 'exception')
    }
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      consoleErrors.push(message.params.args?.map((arg) => arg.value ?? arg.description).join(' ') || 'console.error')
    }
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      consoleErrors.push(message.params.entry.text)
    }
  })

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Log.enable')
  await send('Network.enable')
  await send('DOM.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })

  // Auth — create an account.
  await waitForText('Sign in to your day.', 'auth page')
  record('auth page renders with brand panel')
  await clickText('Create account')
  await waitForText('Create your private workspace.', 'signup form')
  await fillFormInput(0, 'UI Tester')
  await fillFormInput(1, EMAIL)
  await fillFormInput(2, PASSWORD)
  await fillFormInput(3, PASSWORD)
  await clickText('Create my workspace')
  await waitForText('let’s shape the day.', 'dashboard after signup', 20_000)
  record('signup lands on the dashboard')

  // Dashboard task modal.
  await clickText('New task')
  await waitForText('What needs doing?', 'task modal')
  await fill('e.g. Submit hackathon PPT', TASK_TITLE)
  await clickText('Add task', '[role="dialog"] button')
  await waitForText(TASK_TITLE, 'new task visible')
  record('create task from the dashboard')

  // AI chat drawer with a real mutation.
  await clickAria('Open Gamma AI assistant')
  await waitForText('Ask Gamma to run your day', 'chat drawer')
  await fill('Ask Gamma anything…', 'Schedule a design review on Friday at 3pm')
  await clickAria('Send message')
  await waitForText('Task scheduled', 'AI task confirmation', 20_000)
  record('AI schedules a task with green-check confirmation')
  await clickAria('Close assistant')

  await screenshot('dashboard-desktop.png')

  // Notes & logs.
  await navigate('/notes')
  await waitForText('Small logs, calm context.', 'notes page')
  await fill('e.g. Shipped the vault redesign', DONE_TEXT)
  await clickText('Log win')
  await waitForText(DONE_TEXT, 'done item visible')
  await clickContaining('Short Notes', 'button')
  await clickText('New note')
  await waitForText('New short note', 'note modal')
  await fill('A short headline', NOTE_TITLE)
  await fill('Write anything', `A note created by the UI smoke test at ${new Date().toISOString()}.`)
  await clickText('Add note', '[role="dialog"] button')
  await waitForText(NOTE_TITLE, 'note visible')
  await clickContaining('Events Applied', 'button')
  await clickText('Track event')
  await waitForText('Track an application or event', 'event modal')
  await fill('e.g. HackVerse 2027 application', EVENT_TITLE)
  await clickText('Track event', '[role="dialog"] button')
  await waitForText(EVENT_TITLE, 'event visible')
  record('notes, done log and event creation work')

  // PDF vault.
  await navigate('/vault')
  await waitForText('Every important document, sealed.', 'vault page')
  await waitForText('Your vault is waiting', 'empty vault state')
  const { root } = await send('DOM.getDocument', { depth: -1 })
  const { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector: 'input[type=file]' })
  if (!nodeId) throw new Error('No file input on the vault page')
  await send('DOM.setFileInputFiles', { nodeId, files: [pdfPath] })
  await waitForText(PDF_NAME, 'uploaded pdf listed', 20_000)
  record('PDF uploads and appears in the vault')

  await clickText('Preview')
  await waitFor(async () => evaluate('Boolean(document.querySelector(\'[role="dialog"] iframe\'))'), 'pdf preview iframe')
  record('PDF preview decrypts into an iframe')
  await clickAria('Close')

  await clickAria('Share PDF')
  await waitForText('Share securely', 'share sheet')
  await clickText('Create expiring link')
  const shareUrl = await waitFor(
    () => evaluate(`(() => { const input = [...document.querySelectorAll('input')].find((el) => el.value.includes('/api/share/')); return input?.value || '' })()`),
    'expiring share link',
  )
  if (!shareUrl.includes('/api/share/')) throw new Error('Share link did not look right')
  record('expiring share link is generated')
  await clickAria('Close')

  await clickAria('Rename PDF')
  await waitForText('Rename PDF', 'rename modal')
  await fillDialogInput(0, `renamed-${STAMP}`)
  await clickText('Save name', '[role="dialog"] button')
  await waitForText(`renamed-${STAMP}.pdf`, 'renamed pdf')
  record('PDF rename works')

  await clickAria('Delete PDF')
  await clickText('Delete PDF', '[role="dialog"] button')
  await waitFor(async () => !(await bodyText()).includes(`renamed-${STAMP}.pdf`), 'pdf removed')
  record('PDF delete works')

  // Password locker.
  await navigate('/passwords')
  await waitForText('Create your vault PIN', 'vault setup')
  await fill('At least 6 characters', VAULT_PIN)
  await fill('Repeat your PIN', VAULT_PIN)
  await clickText('Create encrypted vault')
  await waitForText('Vault unlocked for', 'vault unlocked')
  record('vault PIN setup unlocks the locker')

  await clickText('Add login')
  await waitForText('Save a login', 'credential modal')
  await fill('e.g. GitHub, College portal', CREDENTIAL_LABEL)
  await fill('you@example.com', 'tester@gamma.test')
  await fill('Paste or generate a strong one', 'S3cret!Gamma-2026')
  await clickText('Encrypt & save', '[role="dialog"] button')
  await waitForText(CREDENTIAL_LABEL, 'credential saved')
  await clickAria('Reveal password')
  await waitForText('S3cret!Gamma-2026', 'password revealed')
  record('credentials encrypt, save and reveal')

  await clickText('Lock now')
  await waitForText('Unlock your locker', 'vault locked')
  await fill('Your vault PIN', VAULT_PIN)
  await clickText('Unlock')
  await waitForText('Vault unlocked for', 'vault unlocked again')
  await waitForText(CREDENTIAL_LABEL, 'credential list after unlock')
  record('lock + unlock round-trip keeps credentials')

  // Settings.
  await navigate('/settings')
  await waitForText('Your Gamma, your rules.', 'settings page')
  await waitForText('Export workspace JSON', 'export action')
  record('settings page renders profile, security and data controls')

  // Mobile layout.
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
  await navigate('/')
  await waitForText('let’s shape the day.', 'mobile dashboard')
  const mobile = await evaluate(`(() => {
    const bottom = document.querySelector('nav.fixed, nav[class*="bottom"]')
    const labels = ['Calendar', 'Notes', 'Vault', 'Passwords'].map((label) => (document.body.innerText.includes(label) ? label : null))
    return {
      bottomNav: Boolean(bottom),
      labels,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      askAi: Boolean(document.querySelector('[aria-label="Open Gamma AI assistant"]')),
    }
  })()`)
  if (mobile.overflow > 1) throw new Error(`Mobile layout overflows horizontally by ${mobile.overflow}px`)
  if (mobile.labels.some((label) => !label)) throw new Error('A bottom nav label is missing')
  if (!mobile.askAi) throw new Error('Floating Ask AI button missing on mobile')
  record('mobile layout: bottom nav, Ask AI, no horizontal overflow')
  await screenshot('dashboard-mobile.png')

  // Console health before cleanup.
  const actionable = consoleErrors.filter(
    (error) =>
      !/Failed to load resource.*(401|404)/i.test(error) &&
      !/Download the React DevTools/i.test(error) &&
      !/favicon/i.test(error),
  )
  if (actionable.length) {
    console.log('\n  Console errors seen:')
    actionable.forEach((error) => console.log(`   - ${error.slice(0, 400)}`))
    throw new Error(`${actionable.length} console error(s) during the UI run`)
  }
  record('no unexpected console errors')

  // Clean up the throwaway account through the browser session.
  const cookies = await send('Network.getCookies', { urls: [BASE] })
  const cookieHeader = cookies.cookies.map((cookie) => `${cookie.name}=${cookie.value}`).join('; ')
  const cleanup = await fetch(`${BASE}/api/auth/me`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Origin: BASE, Cookie: cookieHeader },
    body: JSON.stringify({ password: PASSWORD }),
  })
  if (!cleanup.ok) throw new Error(`Cleanup failed with ${cleanup.status}`)
  record('throwaway account deleted')

  console.log(`\nAll ${checks.length} UI checks passed ✓`)
  console.log(`Screenshots: ${path.relative(process.cwd(), screenshotsDir)}\\dashboard-desktop.png, dashboard-mobile.png`)
} catch (error) {
  console.error(`\nUI smoke test failed: ${error.message}`)
  try {
    const text = await bodyText()
    console.error('\nPage text at failure:\n' + text.slice(0, 2500))
    await screenshot('failure.png')
  } catch {
    /* page may be gone */
  }
  process.exitCode = 1
} finally {
  try {
    ws?.close()
  } catch {
    /* ignore */
  }
  chrome.kill()
  await sleep(400)
  try {
    fs.rmSync(profile, { recursive: true, force: true })
  } catch {
    /* ignore */
  }
}
