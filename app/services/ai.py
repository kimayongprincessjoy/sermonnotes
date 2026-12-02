"""AI sermon insights via OpenAI or Anthropic (configurable)."""
import json

import httpx

from .. import config

INSIGHT_SYSTEM_PROMPT = """You are a helpful Christian sermon assistant. You will be given the transcript of a sermon.
Produce a JSON object with EXACTLY these keys:
- suggested_title: string
- main_topic: string
- central_message: string
- sermon_points: array of strings (3-6 main points)
- key_lessons: array of strings
- bible_verses_mentioned: array of objects {reference: string, note: string} — ONLY include verses explicitly quoted or clearly cited in the transcript (e.g. "John 3:16"). Do NOT invent references. If none are explicitly mentioned, return an empty array.
- related_verses: array of objects {reference: string, why: string} — suggested verses thematically related to the message (clearly labelled as suggestions, not claims of quotation)
- key_quotes: array of strings (verbatim or near-verbatim quotes from the transcript)
- practical_applications: array of strings
- reflection_questions: array of strings (3-5 personal reflection questions)
- summary: string (2-4 sentence summary)
Return ONLY valid JSON, no markdown fences."""


def ai_provider() -> str:
    if config.AI_PROVIDER != "auto":
        return config.AI_PROVIDER
    if config.OPENAI_API_KEY:
        return "openai"
    if config.ANTHROPIC_API_KEY:
        return "anthropic"
    return "none"


async def generate_insights(transcript: str, sermon_title: str = "") -> tuple[dict, str]:
    """Returns (payload_dict, provider_name). Raises RuntimeError if not configured."""
    provider = ai_provider()
    if provider == "openai":
        return await _openai_insights(transcript, sermon_title), "openai"
    if provider == "anthropic":
        return await _anthropic_insights(transcript, sermon_title), "anthropic"
    raise RuntimeError(
        "No AI provider configured. Set OPENAI_API_KEY or ANTHROPIC_API_KEY."
    )


def _extract_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        text = text.split("```", 2)[1]
        if text.startswith("json"):
            text = text[4:]
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end == -1:
        raise RuntimeError("AI returned no JSON object")
    return json.loads(text[start:end + 1])


async def _openai_insights(transcript: str, sermon_title: str) -> dict:
    user_msg = f"Sermon title: {sermon_title or 'Unknown'}\n\nTranscript:\n{transcript[:30000]}"
    async with httpx.AsyncClient(timeout=120) as client:
        resp = await client.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {config.OPENAI_API_KEY}"},
            json={
                "model": config.AI_MODEL_OPENAI,
                "messages": [
                    {"role": "system", "content": INSIGHT_SYSTEM_PROMPT},
                    {"role": "user", "content": user_msg},
                ],
                "response_format": {"type": "json_object"},
                "temperature": 0.4,
            },
        )
    if resp.status_code != 200:
        raise RuntimeError(f"OpenAI request failed ({resp.status_code}): {resp.text[:300]}")
    content = resp.json()["choices"][0]["message"]["content"]
    return _extract_json(content)


async def _anthropic_insights(transcript: str, sermon_title: str) -> dict:
    user_msg = f"Sermon title: {sermon_title or 'Unknown'}\n\nTranscript:\n{transcript[:30000]}"
    async with httpx.AsyncClient(timeout=120) as client:
        resp = await client.post(
            "https://api.anthropic.com/v1/messages",
            headers={
                "x-api-key": config.ANTHROPIC_API_KEY,
                "anthropic-version": "2023-06-01",
                "content-type": "application/json",
            },
            json={
                "model": config.AI_MODEL_ANTHROPIC,
                "max_tokens": 4096,
                "system": INSIGHT_SYSTEM_PROMPT,
                "messages": [{"role": "user", "content": user_msg}],
            },
        )
    if resp.status_code != 200:
        raise RuntimeError(f"Anthropic request failed ({resp.status_code}): {resp.text[:300]}")
    content = "".join(
        block.get("text", "") for block in resp.json().get("content", [])
        if block.get("type") == "text"
    )
    return _extract_json(content)
