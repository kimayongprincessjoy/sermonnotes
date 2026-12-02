"""Bible book metadata, KJV text proxy, and transcript reference detection."""
import re

import httpx

from .. import config

# (name, chapters) — Protestant 66-book canon
BOOKS = [
    ("Genesis", 50), ("Exodus", 40), ("Leviticus", 27), ("Numbers", 36),
    ("Deuteronomy", 34), ("Joshua", 24), ("Judges", 21), ("Ruth", 4),
    ("1 Samuel", 31), ("2 Samuel", 24), ("1 Kings", 22), ("2 Kings", 25),
    ("1 Chronicles", 29), ("2 Chronicles", 36), ("Ezra", 10), ("Nehemiah", 13),
    ("Esther", 10), ("Job", 42), ("Psalms", 150), ("Proverbs", 31),
    ("Ecclesiastes", 12), ("Song of Solomon", 8), ("Isaiah", 66), ("Jeremiah", 52),
    ("Lamentations", 5), ("Ezekiel", 48), ("Daniel", 12), ("Hosea", 14),
    ("Joel", 3), ("Amos", 9), ("Obadiah", 1), ("Jonah", 4), ("Micah", 7),
    ("Nahum", 3), ("Habakkuk", 3), ("Zephaniah", 3), ("Haggai", 2),
    ("Zechariah", 14), ("Malachi", 4),
    ("Matthew", 28), ("Mark", 16), ("Luke", 24), ("John", 21), ("Acts", 28),
    ("Romans", 16), ("1 Corinthians", 16), ("2 Corinthians", 13),
    ("Galatians", 6), ("Ephesians", 6), ("Philippians", 4), ("Colossians", 4),
    ("1 Thessalonians", 5), ("2 Thessalonians", 3), ("1 Timothy", 6),
    ("2 Timothy", 4), ("Titus", 3), ("Philemon", 1), ("Hebrews", 13),
    ("James", 5), ("1 Peter", 5), ("2 Peter", 3), ("1 John", 5),
    ("2 John", 1), ("3 John", 1), ("Jude", 1), ("Revelation", 22),
]

BOOK_LOOKUP = {name.lower(): (name, chapters) for name, chapters in BOOKS}
# common abbreviations and alternate names spoken in sermons
ALIASES = {
    "psalm": "Psalms", "psa": "Psalms", "ps": "Psalms",
    "song of songs": "Song of Solomon", "canticles": "Song of Solomon",
    "revelation": "Revelation", "revelations": "Revelation",
    "ecclesiastes": "Ecclesiastes", "preacher": "Ecclesiastes",
}


def normalize_book(raw: str) -> str | None:
    raw = raw.strip().lower()
    raw = re.sub(r"\s+", " ", raw)
    if raw in BOOK_LOOKUP:
        return BOOK_LOOKUP[raw][0]
    if raw in ALIASES:
        return ALIASES[raw]
    # handle "first/second book of X" style minimally
    return None


def book_info(book: str) -> tuple[str, int] | None:
    key = book.strip().lower()
    if key in BOOK_LOOKUP:
        return BOOK_LOOKUP[key]
    for name, chapters in BOOKS:
        if name.lower() == key:
            return name, chapters
    return None


# Matches patterns like "John 3:16", "Romans 8:28-30", "1 Corinthians 13",
# "Psalm twenty-three" is handled loosely; numeric references only.
_REF_RE = re.compile(
    r"\b((?:[123]\s+)?[A-Za-z]+(?:\s+of\s+[A-Za-z]+)?)\s+"
    r"(\d{1,3})(?::(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?)?",
    re.IGNORECASE,
)


def detect_references(text: str) -> list[dict]:
    """Extract likely Bible references from transcript text.

    Returns list of {book, chapter, verse_start, verse_end, snippet}.
    Only explicit 'Book chapter:verse' style patterns are returned —
    generic religious phrases are NOT treated as references.
    """
    found = []
    seen = set()
    for m in _REF_RE.finditer(text):
        raw_book = m.group(1).strip()
        book = normalize_book(raw_book)
        if book is None:
            continue
        info = book_info(book)
        if info is None:
            continue
        _, max_ch = info
        chapter = int(m.group(2))
        if chapter < 1 or chapter > max_ch:
            continue
        vs = int(m.group(3)) if m.group(3) else 0
        ve = int(m.group(4)) if m.group(4) else vs
        if vs and (vs < 1 or vs > 200 or ve < vs or ve > 200):
            continue
        key = (book, chapter, vs, ve)
        if key in seen:
            continue
        seen.add(key)
        found.append({
            "book": book,
            "chapter": chapter,
            "verse_start": vs or 1,
            "verse_end": ve or vs or 1,
            "snippet": text[max(0, m.start() - 60): m.end() + 60].strip(),
        })
        if len(found) >= 50:
            break
    return found


async def fetch_chapter(book: str, chapter: int) -> dict | None:
    """Fetch a KJV chapter from bible-api.com. Returns None on failure."""
    info = book_info(book)
    if info is None:
        return None
    name, max_ch = info
    if chapter < 1 or chapter > max_ch:
        return None
    slug = name.lower().replace(" ", "%20")
    url = f"{config.BIBLE_API_BASE}/{slug}+{chapter}?translation=kjv"
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            resp = await client.get(url)
        if resp.status_code != 200:
            return None
        data = resp.json()
        verses = data.get("verses", [])
        return {
            "book": name,
            "chapter": chapter,
            "verses": [
                {"verse": v.get("verse"), "text": v.get("text", "")}
                for v in verses
            ],
            "translation": data.get("translation_name", "KJV"),
        }
    except Exception:
        return None
