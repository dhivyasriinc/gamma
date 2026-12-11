# Gamma

**Your AI day, organized.** Gamma is a personal AI calendar, short-notes workspace, encrypted PDF vault and credentials locker — multi-user, mobile-first and installable as a PWA.

Built with React 18 + TypeScript + Vite on the front end and Express 4 + `node:sqlite` on the back end. No external database, no native modules, no cloud dependencies.

---

## Features

### AI calendar & chat
- Monthly colour-coded calendar with typed highlights:
  - **Red** — urgent, glowing
  - **Purple** — applied events
  - **Green** — completed
  - **Amber** — upcoming
- Docked AI chat on desktop, floating “Ask AI” sheet on mobile.
- Real CRUD from natural language, with green-check confirmations:
  - `Schedule a design review on Friday at 3pm`
  - `Move my Friday task to next Tuesday`
  - `Highlight Dec 11 in purple`
  - `What events do I have coming up?`
- Deterministic server-side parser — works with **no API key**. An optional LLM answer layer can be enabled via env vars.

### Short notes & logs
- **Things I Done** — quick wins, editable, one tap from the dashboard.
- **Events Applied** — applications/hackathons with status and attached PDFs.
- **General short notes** — masonry note cards with PDF attachments and inline preview.

### PDF vault
- Upload, search, preview, rename and delete PDFs.
- Files are validated by magic bytes and **encrypted at rest** with AES-256-GCM.
- Share natively via the Web Share API (files), download, or create an **expiring secure link**.

### Password locker
- Client-side **AES-256-GCM** encryption with **PBKDF2-SHA256 (210k iterations)** from a vault PIN.
- Server stores only salt, verifier ciphertext and opaque credential blobs — never plaintext.
- Show/hide, copy with clipboard auto-clear, password generator, auto-hide, manual lock and idle auto-lock.
- The vault PIN never leaves the device and is unrecoverable by design.

### Accounts & isolation
- Email/password sign-up, sign-in, sign-out, 30-day persistent sessions.
- Every task, note, event, PDF, credential and chat message is scoped to the authenticated `user_id`.
- Cross-user reads are blocked at the SQL layer and covered by tests.

### PWA
- `manifest.json` with `name: "Gamma"`, `short_name: "Gamma"`, PNG icons and maskable icons.
- Service worker for an installable app shell and offline support.
- Install prompt in the app, responsive desktop sidebar + mobile bottom navigation.

---

## Quick start

Requirements: **Node.js 24+** (for the built-in `node:sqlite` module) and npm.

```bash
npm install
cp .env.example .env      # optional in local dev — defaults work
npm run dev               # API on :8787, Vite on :5173
```

Open <http://localhost:5173>. Sign up, or use the one-click demo workspace on the sign-in screen.

### Production build

```bash
npm run build             # tsc + vite build → dist/
npm start                 # Express serves the API and the built UI on :8787
```

Open <http://localhost:8787>.

> The service worker only registers in the production build, so install the PWA from `npm start` (or any HTTPS deployment), not the Vite dev server.

---

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Runs the API (watch mode) and Vite together |
| `npm run dev:web` | Vite dev server only |
| `npm run dev:server` | Express API in watch mode |
| `npm run build` | Type-check and build the production bundle |
| `npm start` | Serve the built app and API from Express |
| `npm run preview` | Preview the built front end with Vite |
| `npm run icons` | Regenerate PWA icons into `public/icons` |
| `npm run db:reset` | Delete the local SQLite database and uploads |

### Smoke tests

```bash
node scripts/smoke.mjs      # 21 API checks: auth, isolation, AI CRUD, PDFs, vault, search
node scripts/ui-smoke.mjs   # headless Chrome end-to-end UI run (needs a running server)
```

`ui-smoke.mjs` creates a throwaway account, exercises the dashboard, AI chat, notes, PDF share links, credential vault and mobile layout, writes screenshots to `screenshots/`, then deletes the account. It looks for Chrome/Edge automatically; override with `CHROME_PATH` and `BASE_URL`.

---

## Environment variables

Copy `.env.example` to `.env`. Everything is optional locally.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8787` | API / production server port |
| `APP_ORIGIN` | — | Comma-separated extra origins allowed to call the API |
| `JWT_SECRET` | dev fallback | HS256 session signing secret — **set in production** |
| `FILE_ENCRYPTION_KEY` | falls back to `JWT_SECRET` | Key material for PDFs encrypted at rest |
| `DATA_DIR` | `.data` | SQLite database + encrypted uploads |
| `UPLOAD_MAX_MB` | `25` | Max PDF upload size |
| `COOKIE_SECURE` | `false` | Set `true` behind HTTPS |
| `ALLOW_DEMO` | `true` | Show the demo workspace button on sign-in |
| `AI_LLM_ENABLED` | `false` | Enable the optional LLM answer layer |
| `OPENAI_API_KEY` | — | Key for the optional LLM layer |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | OpenAI-compatible endpoint |
| `OPENAI_MODEL` | `gpt-4o-mini` | Model used for free-form answers |

Generate a strong secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

---

## Project structure

```
server/
  index.js            Express app, security headers, SPA fallback
  db.js               Schema, migrations-by-IF-NOT-EXISTS, query helpers
  lib/
    security.js       scrypt hashing, HS256 JWT, requireAuth, same-origin, rate limits
    ai.js             Deterministic intent parser + optional LLM layer
    mappers.js        Row → API shape
  routes/
    auth.js           signup / login / demo / me / export / delete
    workspace.js      tasks, highlights, done items, events, notes, search
    pdfs.js           encrypted upload, preview, rename, delete, expiring shares
    security.js       vault metadata + credentials
    chat.js           transcript + AI command execution

src/
  main.tsx            Providers, PWA registration
  App.tsx             Routes + protected shell
  context/            Auth, Workspace, Vault, Chat, Toast, Install
  components/
    layout/           AppShell, Sidebar, Topbar, BottomNav, SearchPalette
    calendar/         MonthCalendar + navigation + legend
    chat/             ChatThread, docked ChatDock, mobile ChatDrawer
    workspace/        TaskModal, EventModal, NoteModal, DayDetail, Attachments
    vault/            PdfPreview, ShareSheet
    ui/               Button, Field, Modal, Badge, Avatar, EmptyState, ConfirmDialog
  pages/              Dashboard, Calendar, Notes, Vault, Passwords, Settings, Auth
  lib/                api client, crypto (AES-GCM/PBKDF2), utils
  index.css           Design tokens and component classes

scripts/
  smoke.mjs           API smoke suite
  ui-smoke.mjs        Headless-Chrome UI suite
  generate-icons.mjs  PWA icon generation from a vector mark
  reset-db.mjs        Local data reset
```

---

## Security model

- **Passwords**: `scrypt` with a random 16-byte salt and 64-byte key. Hashes and salts only.
- **Sessions**: HS256 JWT in a 30-day `HttpOnly`, `SameSite=Lax` cookie; `Secure` in production.
- **Isolation**: `requireAuth` on every API route and `WHERE user_id = ?` on every query.
- **Mutations**: same-origin enforcement on non-GET requests; per-user/IP rate limits on login and chat.
- **PDFs**: magic-byte validation, encrypted on disk with AES-256-GCM, ownership-checked on every read.
- **Shares**: 256-bit random tokens with a configurable expiry; no listing endpoint.
- **Credentials**: encrypted in the browser before upload. The server can store and return the ciphertext blob but cannot decrypt it.
- **Vault PIN**: PBKDF2-derived key held in memory only; auto-lock on idle, manual lock, or tab close.
- **Headers**: CSP, `X-Frame-Options: DENY`, `nosniff`, strict referrer policy and a restrictive permissions policy.

For production, set strong `JWT_SECRET` / `FILE_ENCRYPTION_KEY`, serve over HTTPS with `COOKIE_SECURE=true`, and back up `DATA_DIR`.

---

## Notes

- `node:sqlite` prints an `ExperimentalWarning` on Node 24; it is expected and harmless.
- Data lives in `.data/gamma.db` plus `.data/uploads/`. Run `npm run db:reset` to start clean.
- The deterministic AI parser handles scheduling, rescheduling, highlights, applications, notes, queries and summaries. Free-form questions fall back to summaries unless `AI_LLM_ENABLED=true`.
