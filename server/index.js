import fs from 'node:fs'
import path from 'node:path'
import app from './app.js'
import { initDb, nowIso, run, usingRemoteDb, DATA_DIR } from './db.js'

/* Local / long-lived server entry point. On Vercel the app is exported from
   `api/index.js` instead, and no socket is opened. */

await initDb()

// Opportunistic cleanup — share links also self-expire when opened.
run('DELETE FROM pdf_shares WHERE expires_at < ?', nowIso()).catch(() => {})

const port = Number(process.env.PORT) || 8787
const distDir = path.join(process.cwd(), 'dist')
const server = app.listen(port, '0.0.0.0', () => {
  console.log(`\n  Γ Gamma API listening on http://localhost:${port}`)
  console.log(`  Data: ${usingRemoteDb ? 'Turso (remote libSQL)' : DATA_DIR}`)
  console.log(`  UI: ${fs.existsSync(distDir) ? `http://localhost:${port}` : 'http://localhost:5173 (npm run dev)'}\n`)
})

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`\n  Port ${port} is already in use. Set PORT in .env or stop the other process.\n`)
    process.exit(1)
  }
  throw error
})

function shutdown() {
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 3000).unref()
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
