# Deployment Guide

SermonNotes can be deployed in a few ways. Choose based on your experience and needs:

| Option | Difficulty | Cost | Best for |
|---|---|---|---|
| **Render (PaaS)** | Easy | Free tier available | Quick deployment, no server management |
| **Railway (PaaS)** | Easy | Free tier included | Full-stack app with Postgres built-in |
| **Docker + VPS** | Medium | $5–20/mo | Full control, scalable, multi-service |
| **Docker Compose (local)** | Easy | Free | Testing production-like setup locally |

---

## Option 1: Deploy on Render (recommended for beginners)

Render handles SSL, logging, and restarts automatically.

### Prerequisites

- GitHub account with your SermonNotes repo pushed
- Render account (free)

### Backend (FastAPI)

1. Create a file `backend/requirements.txt` (already exists)
2. Create `backend/runtime.txt` for Python version:
   ```
   python-3.13
   ```
3. In Render, create a **Web Service**:
   - Connect your GitHub repo
   - Root directory: `backend`
   - Build command: `pip install -r requirements.txt`
   - Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Environment variables (from `backend/.env.example`):
     - `JWT_SECRET` → generate a long random string
     - `DATABASE_URL` → Render Postgres (automatically created if you add a Postgres database)
     - `OPENAI_API_KEY`, `DEEPGRAM_API_KEY`, `ANTHROPIC_API_KEY` → optional
   - Plan: Free (has sleep on inactivity) or Starter ($7/mo for no sleep)

### Frontend (React + Vite)

1. Create `frontend/.env.production`:
   ```
   VITE_API_URL=https://your-backend-url.onrender.com
   ```
2. Update `frontend/vite.config.js` to use `VITE_API_URL`:
   ```js
   server: {
     proxy: process.env.VITE_API_URL
       ? {
           target: process.env.VITE_API_URL,
           changeOrigin: true,
         }
       : {
           target: 'http://localhost:8002',
           changeOrigin: true,
         },
   }
   ```
3. In Render, create a **Static Site**:
   - Root directory: `frontend`
   - Build command: `npm install && npm run build`
   - Output directory: `dist`
   - Publish directory: `dist`
   - No environment variables needed
   - Custom domain: optional (Render handles SSL automatically)

### Postgres Database

In Render, create a **PostgreSQL** database:
- Link it to your backend service as `DATABASE_URL`
- Or manually set `DATABASE_URL` in backend environment variables

### Object Storage for Audio (optional but recommended)

- **Backblaze B2** (cheap) or **Supabase Storage** (generous free tier)
- Update backend `config.py` to use an S3-compatible SDK (`boto3` or `supabase-py`)
- Store audio files there instead of local filesystem

---

## Option 2: Deploy on Railway (even easier for full-stack)

Railway builds and runs the whole app with Postgres included.

1. Push your repo to GitHub
2. On Railway, click "New Project" → "Deploy from GitHub repo"
3. Railway auto-detects services:
   - **Backend** (Python + FastAPI)
   - **Frontend** (Node + Vite)
   - **PostgreSQL** (database)
4. Configure each service:
   - Backend: set environment variables from `backend/.env.example`
   - Frontend: build command `npm install && npm run build`, start command `npm run preview` (or use Railway's static site)
5. Railway gives you a URL for each service; set `VITE_API_URL` in frontend

---

## Option 3: Docker + VPS (DigitalOcean, Linode, AWS Lightsail)

Full control, suitable for scaling.

### Docker Compose setup

Create `docker-compose.yml` in the project root:

```yaml
version: '3.9'

services:
  backend:
    build: ./backend
    ports:
      - "8002:8002"
    environment:
      - DATABASE_URL=postgresql://sermonnotes:password@db:5432/sermonnotes
      - JWT_SECRET=your-long-random-secret
      - OPENAI_API_KEY=${OPENAI_API_KEY:-}
      - DEEPGRAM_API_KEY=${DEEPGRAM_API_KEY:-}
      - ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY:-}
    depends_on:
      - db
    volumes:
      - ./backend/storage:/app/storage

  frontend:
    build: ./frontend
    ports:
      - "5174:80"
    environment:
      - VITE_API_URL=http://localhost:8002
    depends_on:
      - backend

  db:
    image: postgres:15
    environment:
      - POSTGRES_USER=sermonnotes
      - POSTGRES_PASSWORD=password
      - POSTGRES_DB=sermonnotes
    volumes:
      - postgres_data:/var/lib/postgresql/data

volumes:
  postgres_data:
```

### Backend Dockerfile

Create `backend/Dockerfile`:

```dockerfile
FROM python:3.13-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

RUN mkdir -p storage/audio storage/uploads

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8002"]
```

### Frontend Dockerfile

Create `frontend/Dockerfile`:

```dockerfile
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
```

Create `frontend/nginx.conf`:

```nginx
server {
    listen 80;
    root /usr/share/nginx/html;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://backend:8002;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### Deploy on a VPS

1. Spin up a VPS (DigitalOcean Droplet, Linode, AWS Lightsail) with Ubuntu 22.04
2. SSH in:
   ```bash
   ssh root@your-vps-ip
   ```
3. Install Docker and Docker Compose:
   ```bash
   curl -fsSL https://get.docker.com -o get-docker.sh
   sh get-docker.sh
   curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
   chmod +x /usr/local/bin/docker-compose
   ```
4. Clone your repo:
   ```bash
   git clone https://github.com/your-username/SermonNotes.git
   cd SermonNotes
   ```
5. Create `.env` file with secrets:
   ```bash
   JWT_SECRET=your-long-random-secret
   OPENAI_API_KEY=...  # optional
   ```
6. Run:
   ```bash
   docker-compose up -d --build
   ```

### HTTPS with Caddy (automatic SSL)

Replace the frontend container with Caddy:

```yaml
  caddy:
    image: caddy:2-alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile
      - caddy_data:/data
    depends_on:
      - frontend
      - backend

volumes:
  caddy_data:
```

Create `Caddyfile`:

```
your-domain.com {
    reverse_proxy frontend:80
}

api.your-domain.com {
    reverse_proxy backend:8002
}
```

Caddy automatically provisions Let's Encrypt SSL certificates.

---

## Postgres Migration (for production)

The app uses SQLite by default. For production, switch to Postgres:

1. In `backend/app/config.py`, change:
   ```python
   DB_PATH = DATA_DIR / "sermonnotes.db"
   ```
   to:
   ```python
   DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./storage/sermonnotes.db")
   ```
2. In `backend/app/database.py`, replace the engine:
   ```python
   from .config import DATABASE_URL

   engine = create_engine(DATABASE_URL, pool_pre_ping=True)
   ```
3. Install `psycopg2-binary` in `requirements.txt`:
   ```
   psycopg2-binary>=2.9
   ```
4. Render/Railway will provide `DATABASE_URL` automatically; for Docker, set it in docker-compose.

---

## Object Storage for Audio (recommended)

Local filesystem works but doesn't scale. Use S3-compatible storage:

### Using Supabase Storage (free tier generous)

1. Create a Supabase project
2. Create a Storage bucket named `sermon-audio`
3. Install `supabase` in `backend/requirements.txt`:
   ```
   supabase>=2.0
   ```
4. In `backend/app/config.py`:
   ```python
   SUPABASE_URL = os.getenv("SUPABASE_URL")
   SUPABASE_KEY = os.getenv("SUPABASE_KEY")
   SUPABASE_BUCKET = "sermon-audio"
   ```
5. In `backend/app/routers/sermons.py`, replace local file storage with Supabase upload:
   ```python
   from supabase import create_client

   client = create_client(config.SUPABASE_URL, config.SUPABASE_KEY)

   # In upload_audio endpoint:
   file_name = f"{sermon_id}{ext}"
   client.storage.from_(config.SUPABASE_BUCKET).upload(file_name, file)
   audio_url = f"{config.SUPABASE_URL}/storage/v1/object/public/{config.SUPABASE_BUCKET}/{file_name}"
   s.audio_path = audio_url
   ```

---

## Environment Variables Checklist

For production, ensure these are set:

| Variable | Required? | Notes |
|---|---|---|
| `JWT_SECRET` | Yes | Long random string; rotate if compromised |
| `DATABASE_URL` | Yes (Postgres) | Render/Railway provides it |
| `OPENAI_API_KEY` | Optional | For Whisper + GPT insights |
| `DEEPGRAM_API_KEY` | Optional | For Deepgram transcription |
| `ANTHROPIC_API_KEY` | Optional | For Claude insights |
| `SUPABASE_URL` / `SUPABASE_KEY` | Optional | For object storage |
| `STT_PROVIDER` | Optional | `auto` / `openai` / `deepgram` / `none` |
| `AI_PROVIDER` | Optional | `auto` / `openai` / `anthropic` / `none` |

---

## Testing Deployment Locally

You can simulate production locally with Docker Compose:

```bash
docker-compose up -d --build
```

Then open `http://localhost:5174`. The app behaves exactly like production (Postgres, containers, etc.).

---

## Scaling Considerations

- **Horizontal scaling**: Run multiple backend instances behind a load balancer (nginx)
- **Database**: Use a managed Postgres with connection pooling
- **Audio storage**: S3/Supabase Storage + CDN (CloudFront, Cloudflare)
- **Caching**: Redis for session tokens or AI insights cache
- **Transcription**: Offload to a worker queue (Celery + Redis) for long-running jobs

---

## Quick Summary

| If you want… | Use this |
|---|---|
| Fastest deployment, no server management | Render or Railway |
| Full control, scalable | Docker + VPS + Caddy |
| Test production setup locally | Docker Compose |

For most users, **Render** (backend + static site) is the simplest path. For serious production use, **Docker + VPS** gives you more control.
