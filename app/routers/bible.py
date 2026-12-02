from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import FavoriteVerse, User
from ..schemas import FavoriteVerseIn, FavoriteVerseOut
from ..services import bible as bible_service

router = APIRouter(prefix="/api/bible", tags=["bible"])


@router.get("/books")
def list_books():
    return [{"name": name, "chapters": chapters} for name, chapters in bible_service.BOOKS]


@router.get("/{book}/{chapter}")
async def get_chapter(book: str, chapter: int):
    data = await bible_service.fetch_chapter(book, chapter)
    if data is None:
        raise HTTPException(404, "Chapter not found or Bible API unavailable")
    return data


@router.get("/search")
async def search_verses(q: str = Query(..., min_length=2),
                        book: str = "", chapter: int | None = None):
    """Simple verse search: fetch a chapter (or scan a book range is too heavy,
    so search requires book+chapter or searches Genesis 1 by default is NOT done).
    Instead we search within a specified chapter; if only q is given, we search
    across a small set of well-known chapters is skipped — return helpful error."""
    if not book or chapter is None:
        raise HTTPException(
            400, "Provide book and chapter parameters to search within a chapter. "
                 "Use /api/bible/{book}/{chapter} to browse.")
    data = await bible_service.fetch_chapter(book, chapter)
    if data is None:
        raise HTTPException(404, "Chapter not found")
    ql = q.lower()
    matches = [
        v for v in data["verses"] if ql in v["text"].lower()
    ]
    return {"book": data["book"], "chapter": chapter,
            "query": q, "matches": matches, "total": len(matches)}


# ---------------- Favorites ----------------

@router.get("/favorites", response_model=list[FavoriteVerseOut])
def list_favorites(db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    return db.query(FavoriteVerse).filter(
        FavoriteVerse.user_id == user.id
    ).order_by(FavoriteVerse.created_at.desc()).all()


@router.post("/favorites", response_model=FavoriteVerseOut, status_code=201)
def add_favorite(body: FavoriteVerseIn, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    existing = db.query(FavoriteVerse).filter(
        FavoriteVerse.user_id == user.id,
        FavoriteVerse.book == body.book,
        FavoriteVerse.chapter == body.chapter,
        FavoriteVerse.verse == body.verse,
    ).first()
    if existing:
        return existing
    fav = FavoriteVerse(user_id=user.id, book=body.book, chapter=body.chapter,
                        verse=body.verse, text=body.text)
    db.add(fav)
    db.commit()
    db.refresh(fav)
    return fav


@router.delete("/favorites/{fav_id}", status_code=204)
def remove_favorite(fav_id: int, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    fav = db.query(FavoriteVerse).filter(
        FavoriteVerse.id == fav_id, FavoriteVerse.user_id == user.id).first()
    if fav is None:
        raise HTTPException(404, "Favorite not found")
    db.delete(fav)
    db.commit()
