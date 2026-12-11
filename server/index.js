import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import multer from 'multer'
import authRoutes from './routes/auth.js'
import workspaceRoutes from './routes/workspace.js'
import pdfRoutes, { shareRouter } from './routes/pdfs.js'
import securityRoutes from './routes/security.js'
import chatRoutes from './routes/chat.js'
import { nowIso, run } from './db.js'
import { sameOrigin } from './lib/security.js'

const app = express()
app.disable('x-powered-by')

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  if (!req.path.startsWith('/api/share')) {
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        "connect-src 'self'",
        "manifest-src 'self'",
        "worker-src 'self'",
        "frame-src 'self' blob:",
        "object-src 'self' blob:",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ].join('; '),
    )
  }
  next()
})

app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: false, limit: '1mb' }))

app.get('/api/health', (req, res) => {
  res.json({ ok: true, app: 'Gamma', time: nowIso() })
})

app.use('/api', sameOrigin)
app.use('/api/auth', authRoutes)
app.use('/api/workspace', workspaceRoutes)
app.use('/api/pdfs', pdfRoutes)
app.use('/api/share', shareRouter)
app.use('/api/chat', chatRoutes)
app.use('/api', securityRoutes)

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found.' })
})

/* ------------------------------------------------------------------ */
/*  Production static build + SPA fallback                             */
/* ------------------------------------------------------------------ */

const distDir = path.join(process.cwd(), 'dist')
if (fs.existsSync(distDir)) {
  app.use(
    express.static(distDir, {
      index: false,
      setHeaders(res, filePath) {
        if (/[/\\](sw\.js|manifest\.json|index\.html)$/.test(filePath)) {
          res.setHeader('Cache-Control', 'no-cache')
        } else if (/[/\\]assets[/\\]/.test(filePath)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
        } else {
          res.setHeader('Cache-Control', 'public, max-age=86400')
        }
      },
    }),
  )
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next()
    res.sendFile(path.join(distDir, 'index.html'))
  })
} else {
  app.get('/', (req, res) => {
    res.type('text/plain').send(
      'Gamma API is running. Start the UI with `npm run dev`, or build it first with `npm run build`.',
    )
  })
}

app.use((req, res) => {
  res.status(404).json({ error: 'Not found.' })
})

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'That PDF is larger than the upload limit.' })
    }
    return res.status(400).json({ error: `Upload failed: ${error.message}` })
  }
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body was not valid JSON.' })
  }
  if (error?.message && /Only PDF files/i.test(error.message)) {
    return res.status(415).json({ error: error.message })
  }
  console.error('[gamma] unhandled error:', error)
  const message =
    process.env.NODE_ENV === 'production' ? 'Something went wrong on our side. Please try again.' : error?.message || 'Server error'
  res.status(500).json({ error: message })
})

run('DELETE FROM pdf_shares WHERE expires_at < ?', nowIso())

const port = Number(process.env.PORT) || 8787
const server = app.listen(port, '0.0.0.0', () => {
  console.log(`\n  Γ Gamma API listening on http://localhost:${port}`)
  console.log(`  Data folder: ${path.join(process.cwd(), process.env.DATA_DIR || '.data')}`)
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
