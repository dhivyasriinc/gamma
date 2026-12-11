# Gamma — build plan

Gamma is a personal AI calendar, task scheduler, short-notes workspace, PDF vault and
encrypted credentials locker — multi-user, mobile-first and installable as a PWA.

## 1. Stack

| Layer | Choice | Why |
| --- | --- | --- |
| UI | React 18 + TypeScript + Vite | fast SPA, strict typing, tiny surface area |
| Styling | Tailwind CSS + self-hosted variable fonts | consistent design tokens, no network fonts |
| API | Node 24 + Express 4 | same language, simple deployment |
| DB | `node:sqlite` (`DatabaseSync`) | real relational DB with zero native deps |
| Auth | `scrypt` + HttpOnly signed cookie (HS256) | no plaintext passwords, session survives reloads |
| Uploads | Multer memory buffers → AES-256-GCM files | PDFs encrypted at rest |
| PWA | `vite-plugin-pwa` + generated PNG icons | installable, offline shell, single manifest |
| Icons | `lucide-react` | consistent 1.5px stroke set |

## 2. Data model (all rows scoped by `user_id`)

- `users(id, name, email, password_hash, password_salt, created_at)`
- `tasks(id, user_id, title, notes, date, time, color, priority, done, created_at, updated_at)`
- `highlights(id, user_id, date, color, label, created_at)` — unique per user/day
- `done_items(id, user_id, text, date, created_at)` — Things I Done
- `events(id, user_id, title, org, date, status, notes, color, created_at, updated_at)`
- `notes(id, user_id, title, body, color, pinned, created_at, updated_at)`
- `pdfs(id, user_id, name, size, mime, stored_name, iv, tag, scope, owner_id, created_at)`
  - `scope` is `vault | note | event`; files are encrypted on disk.
- `pdf_shares(token, pdf_id, user_id, expires_at, created_at)` — expiring public links
- `credentials(id, user_id, label, blob, created_at, updated_at)` — `blob` is client ciphertext
- `vaults(user_id, salt, verifier, iterations, created_at)` — PBKDF2 salt + ciphertext verifier
- `chat_messages(id, user_id, role, content, action, created_at)`
- `settings(user_id, auto_lock_minutes, share_expiry_days)`

Foreign keys cascade on user deletion. Indexes on `(user_id, date)` for tasks / events / done.

## 3. Authentication & isolation

1. Sign-up validates email + 8-char password, hashes with `scrypt` (16-byte salt, 64-byte key).
2. Login issues a 30-day HS256 JWT in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in prod).
3. Every API route runs `requireAuth`; every SQL statement includes `WHERE user_id = ?`.
4. Mutations require a same-origin `Origin`/`Referer`; login is rate-limited per IP.
5. PDF bytes and share tokens are ownership-checked; share tokens are 32 random bytes + expiry.
6. Export/delete-account endpoints require the account password.

## 4. Credentials encryption

- First visit to the locker: create a vault PIN (≥ 6 chars). Client generates a random 128-bit
  salt and derives a 256-bit AES-GCM key with **PBKDF2-SHA256, 210k iterations**.
- A known verifier is encrypted client-side and stored on the server; the PIN never leaves the
  device and cannot be recovered.
- Each credential enables encrypting `{ username, password, url, notes }` as a single
  `iv:ciphertext` blob with `AAD = user id`.
- The key lives in memory only, auto-locks after the configured idle period, on manual lock,
  and on tab close. Reveal auto-hides after 20 s; copy clears the clipboard after 30 s.

## 5. AI command centre

Deterministic intent parser (server-side, works with no API key):

- **create** — "Schedule hackathon PPT submission on Dec 18 in red"
- **highlight** — "Highlight Dec 11 in purple" / "remove highlight from Dec 11"
- **reschedule** — "Move my Friday task to next Tuesday"
- **complete / delete** — "Mark the PPT task done", "Delete my gym task"
- **log done** — "I finished the design review"
- **event** — "I applied to HackVerse on Jan 4, shortlisted"
- **note** — "Note: ask mentor about the scholarship"
- **query** — "What events do I have coming up?", "Show my tasks tomorrow"
- Dates understand today/tomorrow, weekdays, "next Tuesday", Dec 18, 18/12, in 3 days.
- Replies contain a structured action card; the UI refreshes calendar/cards instantly.
- If `OPENAI_API_KEY` + `AI_LLM_ENABLED=true` are set, an intent-extraction adapter can be
  enabled without changing the UI. Default off so the app is deterministic/offline.

## 6. PDF vault & sharing

1. Upload (PDF magic-byte checked, ≤ 25 MB), encrypted with server AES-256-GCM before writing.
2. Preview via authenticated blob URL in a modal / new tab.
3. Share ladder:
   - native sheet via `navigator.share({ files: [File] })` (mobile + supported desktops),
   - direct download,
   - secure expiring link copied with one tap.
4. Rename, delete, search, and attach PDFs to notes/events.

## 7. PWA

- `manifest.json`: `name`/`short_name` **Gamma**, standalone, navy theme, shortcuts.
- Generated 192/512/maskable + apple-touch icons (no external assets).
- Service worker precaches the app shell only; API responses are never cached (privacy).
- Installable on mobile + desktop, with an in-app install action and iOS instructions.
- Offline banner; graceful skeletons and empty states.

## 8. Delivery

- `npm install`, `npm run dev` (API :8787 + Vite :5173), `npm run build && npm start` (one port).
- `.env.example`, `README.md`, seeded demo workspace button, and smoke tests for auth isolation,
  AI actions, encrypted uploads and share links.
