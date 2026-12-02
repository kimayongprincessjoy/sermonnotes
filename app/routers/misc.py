from collections import Counter

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import (
    BibleReference, Sermon, SermonNote, User, UserSettings,
)
from ..schemas import (
    ChangePasswordIn, MessageOut, ProfileIn, SettingsIn, SettingsOut, UserOut,
)
from ..security import hash_password, verify_password

router = APIRouter(prefix="/api", tags=["reports"])


@router.get("/reports/overview")
def reports_overview(db: Session = Depends(get_db),
                     user: User = Depends(get_current_user)):
    sermons = db.query(Sermon).filter(Sermon.user_id == user.id).all()
    total_sermons = len(sermons)
    total_seconds = sum(s.duration_seconds for s in sermons)
    total_notes = db.query(func.count(SermonNote.id)).filter(
        SermonNote.user_id == user.id).scalar() or 0

    monthly = Counter()
    for s in sermons:
        monthly[s.service_date.strftime("%Y-%m")] += 1
    monthly_series = [
        {"month": k, "count": monthly[k]}
        for k in sorted(monthly.keys())[-12:]
    ]

    book_counts = Counter()
    refs = db.query(BibleReference).filter(BibleReference.user_id == user.id).all()
    for r in refs:
        book_counts[r.book] += 1
    top_books = [{"book": b, "count": c} for b, c in book_counts.most_common(10)]

    history = []
    for s in sorted(sermons, key=lambda x: x.service_date, reverse=True)[:50]:
        words = sum(len(seg.text.split()) for seg in s.segments)
        history.append({
            "id": s.id, "title": s.title, "preacher": s.preacher,
            "service_date": s.service_date, "duration_seconds": s.duration_seconds,
            "word_count": words, "status": s.status, "archived": s.archived,
        })

    return {
        "total_sermons": total_sermons,
        "total_hours": round(total_seconds / 3600, 2),
        "total_transcriptions": sum(1 for s in sermons if s.segments),
        "total_notes": total_notes,
        "monthly_sermons": monthly_series,
        "top_bible_books": top_books,
        "history": history,
    }


# ---------------- Settings / profile ----------------

@router.get("/settings", response_model=SettingsOut)
def get_settings(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if user.settings is None:
        user.settings = UserSettings(user_id=user.id)
        db.commit()
        db.refresh(user)
    return user.settings


@router.put("/settings", response_model=SettingsOut)
def update_settings(body: SettingsIn, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    settings = user.settings
    if settings is None:
        settings = UserSettings(user_id=user.id)
        db.add(settings)
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(settings, field, value)
    db.commit()
    db.refresh(settings)
    return settings


@router.patch("/profile", response_model=UserOut)
def update_profile(body: ProfileIn, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    user.name = body.name
    db.commit()
    db.refresh(user)
    return user


@router.post("/profile/change-password", response_model=MessageOut)
def profile_change_password(body: ChangePasswordIn, db: Session = Depends(get_db),
                            user: User = Depends(get_current_user)):
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(400, "Current password is incorrect")
    user.password_hash = hash_password(body.new_password)
    db.commit()
    return MessageOut(detail="Password updated")
