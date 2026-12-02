"""Speech-to-text provider abstraction.

Providers:
- openai:   OpenAI audio transcription API (whisper / gpt-4o-transcribe)
- deepgram: Deepgram pre-recorded transcription API
- none:     no server-side STT; frontend uses the browser Web Speech API.
"""
import httpx

from .. import config


def active_provider() -> str:
    """Return the configured server-side STT provider name, or 'none'."""
    if config.STT_PROVIDER != "auto":
        return config.STT_PROVIDER
    if config.OPENAI_API_KEY:
        return "openai"
    if config.DEEPGRAM_API_KEY:
        return "deepgram"
    return "none"


async def transcribe_audio(audio_bytes: bytes, filename: str = "chunk.webm",
                           content_type: str = "audio/webm") -> str:
    """Transcribe an audio chunk. Raises RuntimeError if no provider is configured."""
    provider = active_provider()
    if provider == "openai":
        return await _transcribe_openai(audio_bytes, filename, content_type)
    if provider == "deepgram":
        return await _transcribe_deepgram(audio_bytes, content_type)
    raise RuntimeError(
        "No server-side speech-to-text provider configured. "
        "Set OPENAI_API_KEY or DEEPGRAM_API_KEY, or use the browser Web Speech fallback."
    )


async def _transcribe_openai(audio_bytes: bytes, filename: str, content_type: str) -> str:
    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(
            "https://api.openai.com/v1/audio/transcriptions",
            headers={"Authorization": f"Bearer {config.OPENAI_API_KEY}"},
            files={"file": (filename, audio_bytes, content_type)},
            data={"model": "whisper-1", "response_format": "text"},
        )
    if resp.status_code != 200:
        raise RuntimeError(f"OpenAI transcription failed ({resp.status_code}): {resp.text[:300]}")
    return resp.text.strip()


async def _transcribe_deepgram(audio_bytes: bytes, content_type: str) -> str:
    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(
            "https://api.deepgram.com/v1/listen",
            params={"model": "nova-2", "smart_format": "true"},
            headers={
                "Authorization": f"Token {config.DEEPGRAM_API_KEY}",
                "Content-Type": content_type,
            },
            content=audio_bytes,
        )
    if resp.status_code != 200:
        raise RuntimeError(f"Deepgram transcription failed ({resp.status_code}): {resp.text[:300]}")
    data = resp.json()
    try:
        return data["results"]["channels"][0]["alternatives"][0]["transcript"].strip()
    except (KeyError, IndexError):
        return ""
