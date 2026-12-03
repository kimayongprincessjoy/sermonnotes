import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

# minimal .env loader (no external dependency)
_env_file = BASE_DIR / ".env"
if _env_file.exists():
    for line in _env_file.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, _, v = line.partition("=")
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))
DATA_DIR = BASE_DIR / "storage"
AUDIO_DIR = DATA_DIR / "audio"
UPLOAD_DIR = DATA_DIR / "uploads"
DB_PATH = DATA_DIR / "sermonnotes.db"

for d in (DATA_DIR, AUDIO_DIR, UPLOAD_DIR):
    d.mkdir(parents=True, exist_ok=True)

JWT_SECRET = os.getenv("JWT_SECRET", "dev-secret-change-me-in-production")
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_HOURS = int(os.getenv("JWT_EXPIRE_HOURS", "72"))

# Email settings for password reset (Gmail)
SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
EMAIL_FROM = os.getenv("EMAIL_FROM", SMTP_USER or "noreply@sermonnotes.com")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5174")

# Speech-to-text providers (optional). If none configured, the server STT
# endpoint returns 501 and the frontend falls back to the browser Web Speech API.
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
DEEPGRAM_API_KEY = os.getenv("DEEPGRAM_API_KEY", "")
STT_PROVIDER = os.getenv("STT_PROVIDER", "auto")  # auto | openai | deepgram | none

# AI insights provider
AI_PROVIDER = os.getenv("AI_PROVIDER", "auto")  # auto | openai | anthropic | none
AI_MODEL_OPENAI = os.getenv("AI_MODEL_OPENAI", "gpt-4o-mini")
AI_MODEL_ANTHROPIC = os.getenv("AI_MODEL_ANTHROPIC", "claude-sonnet-4-5")
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "")

BIBLE_API_BASE = os.getenv("BIBLE_API_BASE", "https://bible-api.com")
