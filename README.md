git# SermonNotes

A Christian sermon recording, transcription, and Bible study management system.
Record sermons with your microphone, get live speech-to-text transcription,
write notes and reflections, detect Bible references, and generate AI-powered
sermon insights — all in one app.

## Features

- **User accounts** — register, login, JWT auth, password reset, per-user data isolation
- **Sermon recording** — MediaRecorder API, pause/resume, live timer, waveform visualization, mic selection
- **Live transcription** — pluggable: server STT (OpenAI Whisper / Deepgram) with automatic browser Web Speech API fallback (Chrome/Edge)
- **Sermon library** — search, filter, sort, archive, edit, delete
- **Transcription viewer** — timestamps, search, inline edit, copy/TXT download, click-to-seek audio
- **Bookmarks** — mark important moments with labels, jump to timestamps
- **Notes & reflections** — per-sermon notes plus a dedicated My Reflections area
- **Bible (KJV)** — browse any book/chapter via bible-api.com, search verses, favorites
- **Bible reference detection** — scans transcripts for explicit "Book chapter:verse" citations
- **AI Sermon Insights** — OpenAI or Anthropic generates title, points, verses mentioned vs. related verses, quotes, applications, reflection questions
- **Reports** — stats, monthly chart, top Bible books, recording history (Recharts)
- **Light/dark mode**, responsive, collapsible sidebar

## Tech Stack

- **Backend:** Python, FastAPI, SQLAlchemy, SQLite, JWT auth, httpx
- **Frontend:** React 19, Vite, Tailwind CSS 4, React Router, Recharts, Lucide icons
- **STT:** OpenAI Whisper / Deepgram (optional) + browser Web Speech API fallback
- **AI:** OpenAI / Anthropic (optional, configurable)
- **Bible text:** bible-api.com (KJV, no key required)

## Project Structure

```
SermonNotes/
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI app, CORS, router registration
│   │   ├── config.py          # env config + .env loader
│   │   ├── database.py        # SQLAlchemy engine/session (SQLite)
│   │   ├── models.py          # all tables
│   │   ├── schemas.py         # Pydantic request/response models
│   │   ├── security.py        # PBKDF2 password hashing, JWT
│   │   ├── deps.py            # auth dependency
│   │   ├── routers/           # auth, sermons, bible, misc(reports/settings)
│   │   └── services/          # stt.py, ai.py, bible.py
│   ├── storage/               # SQLite db + uploaded audio (created at runtime)
│   ├── requirements.txt
│   └── .env.example
└── frontend/                  # Vite + React app
    └── src/pages/             # Dashboard, Record, Library, SermonDetail, ...
```

## Quick Start

You need **two terminals** — one for the backend, one for the frontend.

### First time only (install dependencies)

```powershell
# Terminal 1 — backend
cd C:\Users\Princess\PersonalProjects\SermonNotes\backend
pip install -r requirements.txt

# Terminal 2 — frontend
cd C:\Users\Princess\PersonalProjects\SermonNotes\frontend
npm install
```

### Every time you want to run the app

**Terminal 1 — backend:**
```powershell
cd C:\Users\Princess\PersonalProjects\SermonNotes\backend
uvicorn app.main:app --port 8002 --reload
```
Leave it running — you'll see `Uvicorn running on http://127.0.0.1:8002`.

**Terminal 2 — frontend:**
```powershell
cd C:\Users\Princess\PersonalProjects\SermonNotes\frontend
npm run dev
```
Leave it running — you'll see `Local: http://localhost:5174/`.

### Open the app

Go to **http://localhost:5174** in your browser (Chrome or Edge recommended —
they support live speech transcription). Register an account and start recording.

> `http://localhost:8002` is the API only — it has no web pages. Opening it in a
> browser just redirects you to the app anyway.

### Optional: API keys for AI features

Copy `backend\.env.example` to `backend\.env` and add keys, then restart the
backend terminal:

- `OPENAI_API_KEY` → Whisper transcription + GPT sermon insights
- `DEEPGRAM_API_KEY` → Deepgram transcription
- `ANTHROPIC_API_KEY` → Claude sermon insights

No keys needed for the rest of the app — transcription falls back to the
browser's built-in speech recognition, and Insights shows a setup message.

All supported `backend/.env` variables:

| Variable | Purpose |
|---|---|
| `JWT_SECRET` | Secret for signing tokens (change in production) |
| `JWT_EXPIRE_HOURS` | Token lifetime, default `72` |
| `OPENAI_API_KEY` | Enables Whisper transcription AND/OR GPT insights |
| `DEEPGRAM_API_KEY` | Enables Deepgram transcription |
| `STT_PROVIDER` | `auto` (default), `openai`, `deepgram`, or `none` |
| `AI_PROVIDER` | `auto` (default), `openai`, `anthropic`, or `none` |
| `ANTHROPIC_API_KEY` | Enables Claude insights |
| `AI_MODEL_OPENAI` | Default `gpt-4o-mini` |
| `AI_MODEL_ANTHROPIC` | Default `claude-sonnet-4-5` |
| `BIBLE_API_BASE` | Default `https://bible-api.com` |

### Troubleshooting

| Problem | Fix |
|---|---|
| `WinError 10013` / port in use | The server is already running in another terminal — just use the browser, or pick a different port |
| `Found another Vite dev process` | `npm run dev` is already running — don't start it twice |
| Page won't load | Check both terminals are running; backend on 8002, frontend on 5174 |
| Live transcription not working | Use Chrome or Edge, and allow microphone permission |

Ports are configurable in `frontend/vite.config.js` (frontend port + API
proxy target) and the `uvicorn --port` command.

## Production & SEO Checklist

The app includes several production-ready features:

- ✅ **Privacy Policy** — `/privacy` page with data handling and third-party service info
- ✅ **Terms of Service** — `/terms` page with user responsibilities and disclaimers
- ✅ **Meta tags** — `<title>`, `<meta name="description">`, Open Graph tags in `index.html`
- ✅ **Favicon** — `/logo/sermonnotes-icon.png` linked in `index.html`
- ✅ **Custom 404 page** — `/not-found` with "Go to Dashboard" CTA
- ✅ **robots.txt** — allows all crawlers, references sitemap
- ✅ **sitemap.xml** — includes `/`, `/privacy`, `/terms`
- ✅ **Account deletion** — Settings → Delete Account removes user + audio files
- ✅ **Form validation** — Pydantic schemas + HTML5 validation on all forms
- ✅ **Primary CTA** — Dashboard has "Start Recording" button

### Before deploying to production

- **Force HTTPS** — run behind a reverse proxy (nginx, Caddy) with TLS. Let's Encrypt is free.
- **API keys off the front end** — never store keys in frontend code. Use environment variables on the backend only.
- **Object storage** — move `backend/storage/audio/` to S3, Supabase Storage, or similar. Update `audio_path` in the DB to object URLs.
- **Managed database** — switch from SQLite to Postgres/MySQL; update `SQLALCHEMY_DATABASE_URL` in `config.py`.
- **Email for password reset** — integrate SMTP/SendGrid to send reset links instead of printing to console.
- **Analytics** — add Google Analytics or Plausible in `index.html` if you need usage tracking.
- **Compress images** — your logos are already PNG; consider using WebP or SVG for faster loading.
- **Test on mobile** — the app is responsive, but test recording/transcription on actual mobile browsers (iOS Safari, Chrome).
- **Color contrast** — charcoal `#1C1917` on white and amber `#D97706` on charcoal pass WCAG AA; verify with a contrast checker if needed.
- **Alt text on images** — logos have `alt="SermonNotes"`; add alt text to any user-uploaded images later.
- **Cookie banner** — not needed — the app only uses localStorage for auth token and theme, no tracking cookies.
- **Spam protection** — registration rate-limiting can be added with `slowapi` or `fastapi-limiter`.
- **Social preview image** — Open Graph points to `/logo/sermonnotes-logo.png`; customize for a production domain.

## API Overview

- `POST /api/auth/register|login|forgot-password|reset-password`, `GET /api/auth/me`
- `GET|POST /api/sermons`, `GET|PATCH|DELETE /api/sermons/{id}`
- `POST /api/sermons/{id}/audio` (upload), `GET /api/sermons/{id}/audio?token=` (stream)
- `GET|POST /api/sermons/{id}/segments`, `PATCH|DELETE /api/segments/{id}`
- `GET /api/sermons/{id}/transcript`, `POST /api/sermons/{id}/transcribe-chunk`
- `GET /api/stt/status`, `GET /api/ai/status`
- Notes: `GET|POST /api/sermons/{id}/notes`, `GET|PATCH|DELETE /api/notes`
- Bookmarks: `GET|POST /api/sermons/{id}/bookmarks`, `GET|PATCH|DELETE /api/bookmarks`
- References: `GET|POST /api/sermons/{id}/references`, `POST .../detect`
- Insights: `GET|POST|PATCH /api/sermons/{id}/insights`
- Bible: `GET /api/bible/books`, `GET /api/bible/{book}/{chapter}`, favorites CRUD
- `GET /api/reports/overview`, `GET|PUT /api/settings`

## Notes & Limitations

- Audio is stored on the local filesystem under `backend/storage/audio/` —
  for production, move to object storage (S3/Supabase Storage) and add a CDN.
- Password reset tokens are printed to the backend console (no email service
  configured); integrate SMTP/SendGrid for production.
- The DB schema is created automatically; for Postgres, change the SQLAlchemy
  URL in `backend/app/database.py` and run Alembic migrations.
