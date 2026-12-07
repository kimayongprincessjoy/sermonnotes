import datetime as dt
import json
import os
from pathlib import Path

from fastapi import (
    APIRouter, Depends, File, HTTPException, Query, UploadFile, status,
)
from fastapi.responses import FileResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import config
from ..database import get_db
from ..deps import get_current_user
from ..models import (
    BibleReference, Sermon, SermonBookmark, SermonInsights, SermonNote,
    TranscriptionSegment, User,
)
from ..schemas import (
    BibleRefIn, BibleRefOut, BookmarkIn, BookmarkOut, BookmarkUpdate,
    InsightOut, InsightUpdate, NoteIn, NoteOut, NoteUpdate, SegmentBatchIn,
    SegmentOut, SegmentUpdate, SermonDetail, SermonIn, SermonOut, SermonUpdate,
)
from ..security import decode_access_token
from ..services import ai as ai_service
from ..services import bible as bible_service
from ..services import stt as stt_service

router = APIRouter(prefix="/api", tags=["sermons"])

ALLOWED_AUDIO_EXT = {".webm", ".ogg", ".oga", ".mp4", ".mp3", ".mpeg", ".wav", ".m4a", ".aac"}
MAX_AUDIO_BYTES = 500 * 1024 * 1024  # 500 MB


def sermon_out(s: Sermon) -> SermonOut:
    words = sum(len(seg.text.split()) for seg in s.segments)
    return SermonOut(
        id=s.id, title=s.title, preacher=s.preacher, location=s.location,
        service_type=s.service_type, service_date=s.service_date,
        duration_seconds=s.duration_seconds, status=s.status, archived=s.archived,
        has_audio=bool(s.audio_path), segment_count=len(s.segments),
        word_count=words, created_at=s.created_at,
    )


def get_sermon_or_404(db: Session, user: User, sermon_id: int) -> Sermon:
    s = db.query(Sermon).filter(Sermon.id == sermon_id, Sermon.user_id == user.id).first()
    if s is None:
        raise HTTPException(404, "Sermon not found")
    return s


# ---------------- Sermons CRUD ----------------

@router.get("/sermons", response_model=list[SermonOut])
def list_sermons(
    q: str = "",
    preacher: str = "",
    service_type: str = "",
    date_from: str = "",
    date_to: str = "",
    sort: str = "newest",
    archived: str = "false",
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    query = db.query(Sermon).filter(Sermon.user_id == user.id)
    if archived == "true":
        query = query.filter(Sermon.archived == True)  # noqa: E712
    elif archived == "false":
        query = query.filter(Sermon.archived == False)  # noqa: E712
    if q:
        like = f"%{q}%"
        query = query.filter(
            (Sermon.title.ilike(like)) | (Sermon.preacher.ilike(like))
            | (Sermon.location.ilike(like))
        )
    if preacher:
        query = query.filter(Sermon.preacher.ilike(f"%{preacher}%"))
    if service_type:
        query = query.filter(Sermon.service_type == service_type)
    if date_from:
        try:
            query = query.filter(Sermon.service_date >= dt.datetime.fromisoformat(date_from))
        except ValueError:
            pass
    if date_to:
        try:
            query = query.filter(Sermon.service_date <= dt.datetime.fromisoformat(date_to))
        except ValueError:
            pass
    order = Sermon.service_date.desc() if sort != "oldest" else Sermon.service_date.asc()
    sermons = query.order_by(order).all()
    return [sermon_out(s) for s in sermons]


@router.post("/sermons", response_model=SermonOut, status_code=201)
def create_sermon(body: SermonIn, db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    sermon = Sermon(
        user_id=user.id, title=body.title or "Untitled Sermon",
        preacher=body.preacher, location=body.location,
        service_type=body.service_type,
        service_date=body.service_date or dt.datetime.now(dt.timezone.utc),
    )
    db.add(sermon)
    db.commit()
    db.refresh(sermon)
    return sermon_out(sermon)


@router.get("/sermons/{sermon_id}", response_model=SermonDetail)
def get_sermon(sermon_id: int, db: Session = Depends(get_db),
               user: User = Depends(get_current_user)):
    s = get_sermon_or_404(db, user, sermon_id)
    out = SermonDetail(**sermon_out(s).model_dump())
    out.audio_url = f"/api/sermons/{s.id}/audio" if s.audio_path else None
    return out


@router.patch("/sermons/{sermon_id}", response_model=SermonOut)
def update_sermon(sermon_id: int, body: SermonUpdate, db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    s = get_sermon_or_404(db, user, sermon_id)
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(s, field, value)
    db.commit()
    db.refresh(s)
    return sermon_out(s)


@router.delete("/sermons/{sermon_id}", status_code=204)
def delete_sermon(sermon_id: int, db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    s = get_sermon_or_404(db, user, sermon_id)
    if s.audio_path and os.path.exists(s.audio_path):
        try:
            os.remove(s.audio_path)
        except OSError:
            pass
    db.delete(s)
    db.commit()


# ---------------- Audio ----------------

@router.post("/sermons/{sermon_id}/audio", response_model=SermonOut)
async def upload_audio(sermon_id: int, file: UploadFile = File(...),
                       db: Session = Depends(get_db),
                       user: User = Depends(get_current_user)):
    s = get_sermon_or_404(db, user, sermon_id)
    filename = file.filename or "audio.webm"
    ext = Path(filename).suffix.lower() or ".webm"
    if ext not in ALLOWED_AUDIO_EXT:
        raise HTTPException(400, f"Unsupported audio format '{ext}'")
    dest_dir = config.AUDIO_DIR / str(user.id)
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / f"{sermon_id}{ext}"
    size = 0
    with dest.open("wb") as f:
        while chunk := await file.read(1024 * 1024):
            size += len(chunk)
            if size > MAX_AUDIO_BYTES:
                dest.unlink(missing_ok=True)
                raise HTTPException(413, "Audio file exceeds 500 MB limit")
            f.write(chunk)
    # remove old audio file if extension changed
    if s.audio_path and s.audio_path != str(dest) and os.path.exists(s.audio_path):
        try:
            os.remove(s.audio_path)
        except OSError:
            pass
    s.audio_path = str(dest)
    db.commit()
    db.refresh(s)
    return sermon_out(s)


@router.get("/sermons/{sermon_id}/audio")
def get_audio(sermon_id: int, token: str | None = Query(None),
              db: Session = Depends(get_db)):
    # HTMLAudioElement cannot send Authorization headers, so accept ?token=
    if token:
        uid = decode_access_token(token)
        user = db.get(User, uid) if uid else None
    else:
        # fall back handled by dependency below if no token — require auth
        raise HTTPException(401, "Missing audio token")
    if user is None:
        raise HTTPException(401, "Invalid audio token")
    s = get_sermon_or_404(db, user, sermon_id)
    if not s.audio_path or not os.path.exists(s.audio_path):
        raise HTTPException(404, "No audio recorded for this sermon")
    media_type = {
        ".webm": "audio/webm", ".ogg": "audio/ogg", ".oga": "audio/ogg",
        ".mp4": "audio/mp4", ".mp3": "audio/mpeg", ".mpeg": "audio/mpeg",
        ".wav": "audio/wav", ".m4a": "audio/mp4", ".aac": "audio/aac",
    }.get(Path(s.audio_path).suffix.lower(), "application/octet-stream")
    return FileResponse(s.audio_path, media_type=media_type, filename=f"sermon-{sermon_id}.audio")


# ---------------- Transcription ----------------

@router.get("/sermons/{sermon_id}/segments", response_model=list[SegmentOut])
def list_segments(sermon_id: int, db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    s = get_sermon_or_404(db, user, sermon_id)
    return s.segments


@router.post("/sermons/{sermon_id}/segments", response_model=list[SegmentOut], status_code=201)
def add_segments(sermon_id: int, body: SegmentBatchIn, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    s = get_sermon_or_404(db, user, sermon_id)
    max_seq = db.query(func.max(TranscriptionSegment.seq)).filter(
        TranscriptionSegment.sermon_id == sermon_id).scalar() or 0
    created = []
    for i, seg in enumerate(body.segments):
        if not seg.text.strip():
            continue
        row = TranscriptionSegment(
            sermon_id=s.id, user_id=user.id, seq=max_seq + i + 1,
            start_ms=seg.start_ms, end_ms=seg.end_ms,
            text=seg.text.strip(), source=seg.source,
        )
        db.add(row)
        created.append(row)
    db.commit()
    for r in created:
        db.refresh(r)
    return created


@router.patch("/segments/{segment_id}", response_model=SegmentOut)
def update_segment(segment_id: int, body: SegmentUpdate, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    seg = db.query(TranscriptionSegment).filter(
        TranscriptionSegment.id == segment_id,
        TranscriptionSegment.user_id == user.id).first()
    if seg is None:
        raise HTTPException(404, "Segment not found")
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(seg, field, value)
    db.commit()
    db.refresh(seg)
    return seg


@router.delete("/segments/{segment_id}", status_code=204)
def delete_segment(segment_id: int, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    seg = db.query(TranscriptionSegment).filter(
        TranscriptionSegment.id == segment_id,
        TranscriptionSegment.user_id == user.id).first()
    if seg is None:
        raise HTTPException(404, "Segment not found")
    db.delete(seg)
    db.commit()


@router.get("/sermons/{sermon_id}/transcript")
def get_transcript(sermon_id: int, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    s = get_sermon_or_404(db, user, sermon_id)
    segments = sorted(s.segments, key=lambda x: x.seq)
    full_text = " ".join(seg.text.strip() for seg in segments if seg.text.strip())
    return {
        "sermon_id": s.id,
        "word_count": len(full_text.split()),
        "segments": [
            {"id": seg.id, "seq": seg.seq, "start_ms": seg.start_ms,
             "end_ms": seg.end_ms, "text": seg.text, "source": seg.source}
            for seg in segments
        ],
        "text": full_text,
    }


@router.post("/sermons/{sermon_id}/transcribe-chunk")
async def transcribe_chunk(sermon_id: int, file: UploadFile = File(...),
                           db: Session = Depends(get_db),
                           user: User = Depends(get_current_user)):
    """Transcribe an audio chunk with the configured server-side STT provider."""
    s = get_sermon_or_404(db, user, sermon_id)
    audio = await file.read()
    if not audio:
        raise HTTPException(400, "Empty audio chunk")
    try:
        text = await stt_service.transcribe_audio(
            audio, filename=file.filename or "chunk.webm",
            content_type=file.content_type or "audio/webm")
    except RuntimeError as e:
        raise HTTPException(501, str(e))
    if not text.strip():
        return {"text": "", "provider": stt_service.active_provider()}
    max_seq = db.query(func.max(TranscriptionSegment.seq)).filter(
        TranscriptionSegment.sermon_id == sermon_id).scalar() or 0
    seg = TranscriptionSegment(
        sermon_id=s.id, user_id=user.id, seq=max_seq + 1,
        start_ms=0, end_ms=0, text=text.strip(),
        source=stt_service.active_provider(),
    )
    db.add(seg)
    db.commit()
    db.refresh(seg)
    return {"text": text.strip(), "provider": seg.source, "segment_id": seg.id}


@router.get("/stt/status")
def stt_status():
    return {"provider": stt_service.active_provider(),
            "fallback": "webspeech"}


# ---------------- Notes ----------------

@router.get("/sermons/{sermon_id}/notes", response_model=list[NoteOut])
def list_sermon_notes(sermon_id: int, db: Session = Depends(get_db),
                      user: User = Depends(get_current_user)):
    get_sermon_or_404(db, user, sermon_id)
    return db.query(SermonNote).filter(
        SermonNote.sermon_id == sermon_id, SermonNote.user_id == user.id
    ).order_by(SermonNote.created_at).all()


@router.post("/sermons/{sermon_id}/notes", response_model=NoteOut, status_code=201)
def create_note(sermon_id: int, body: NoteIn, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    get_sermon_or_404(db, user, sermon_id)
    note = SermonNote(sermon_id=sermon_id, user_id=user.id,
                      kind=body.kind if body.kind in ("note", "reflection") else "note",
                      title=body.title, content=body.content)
    db.add(note)
    db.commit()
    db.refresh(note)
    return note


@router.get("/notes", response_model=list[NoteOut])
def list_all_notes(kind: str = "", sermon_id: int | None = None,
                   db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    q = db.query(SermonNote).filter(SermonNote.user_id == user.id)
    if kind:
        q = q.filter(SermonNote.kind == kind)
    if sermon_id:
        q = q.filter(SermonNote.sermon_id == sermon_id)
    return q.order_by(SermonNote.updated_at.desc()).all()


@router.patch("/notes/{note_id}", response_model=NoteOut)
def update_note(note_id: int, body: NoteUpdate, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    note = db.query(SermonNote).filter(
        SermonNote.id == note_id, SermonNote.user_id == user.id).first()
    if note is None:
        raise HTTPException(404, "Note not found")
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(note, field, value)
    db.commit()
    db.refresh(note)
    return note


@router.delete("/notes/{note_id}", status_code=204)
def delete_note(note_id: int, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    note = db.query(SermonNote).filter(
        SermonNote.id == note_id, SermonNote.user_id == user.id).first()
    if note is None:
        raise HTTPException(404, "Note not found")
    db.delete(note)
    db.commit()


# ---------------- Bookmarks ----------------

@router.get("/sermons/{sermon_id}/bookmarks", response_model=list[BookmarkOut])
def list_bookmarks(sermon_id: int, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    get_sermon_or_404(db, user, sermon_id)
    return db.query(SermonBookmark).filter(
        SermonBookmark.sermon_id == sermon_id,
        SermonBookmark.user_id == user.id
    ).order_by(SermonBookmark.timestamp_ms).all()


@router.post("/sermons/{sermon_id}/bookmarks", response_model=BookmarkOut, status_code=201)
def create_bookmark(sermon_id: int, body: BookmarkIn, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    get_sermon_or_404(db, user, sermon_id)
    bm = SermonBookmark(sermon_id=sermon_id, user_id=user.id,
                        timestamp_ms=body.timestamp_ms, label=body.label,
                        comment=body.comment)
    db.add(bm)
    db.commit()
    db.refresh(bm)
    return bm


@router.get("/bookmarks", response_model=list[dict])
def list_all_bookmarks(db: Session = Depends(get_db),
                       user: User = Depends(get_current_user)):
    rows = db.query(SermonBookmark, Sermon.title).join(
        Sermon, SermonBookmark.sermon_id == Sermon.id
    ).filter(SermonBookmark.user_id == user.id).order_by(
        SermonBookmark.created_at.desc()).all()
    return [
        {"id": b.id, "sermon_id": b.sermon_id, "sermon_title": title,
         "timestamp_ms": b.timestamp_ms, "label": b.label,
         "comment": b.comment, "created_at": b.created_at}
        for b, title in rows
    ]


@router.patch("/bookmarks/{bookmark_id}", response_model=BookmarkOut)
def update_bookmark(bookmark_id: int, body: BookmarkUpdate,
                    db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    bm = db.query(SermonBookmark).filter(
        SermonBookmark.id == bookmark_id,
        SermonBookmark.user_id == user.id).first()
    if bm is None:
        raise HTTPException(404, "Bookmark not found")
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(bm, field, value)
    db.commit()
    db.refresh(bm)
    return bm


@router.delete("/bookmarks/{bookmark_id}", status_code=204)
def delete_bookmark(bookmark_id: int, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    bm = db.query(SermonBookmark).filter(
        SermonBookmark.id == bookmark_id,
        SermonBookmark.user_id == user.id).first()
    if bm is None:
        raise HTTPException(404, "Bookmark not found")
    db.delete(bm)
    db.commit()


# ---------------- Bible references ----------------

@router.get("/sermons/{sermon_id}/references", response_model=list[BibleRefOut])
def list_references(sermon_id: int, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    get_sermon_or_404(db, user, sermon_id)
    return db.query(BibleReference).filter(
        BibleReference.sermon_id == sermon_id,
        BibleReference.user_id == user.id).all()


@router.post("/sermons/{sermon_id}/references", response_model=BibleRefOut, status_code=201)
def create_reference(sermon_id: int, body: BibleRefIn, db: Session = Depends(get_db),
                     user: User = Depends(get_current_user)):
    get_sermon_or_404(db, user, sermon_id)
    ref = BibleReference(sermon_id=sermon_id, user_id=user.id, detected=False,
                         book=body.book, chapter=body.chapter,
                         verse_start=body.verse_start, verse_end=body.verse_end,
                         note=body.note)
    db.add(ref)
    db.commit()
    db.refresh(ref)
    return ref


@router.post("/sermons/{sermon_id}/references/detect", response_model=list[BibleRefOut])
def detect_references(sermon_id: int, db: Session = Depends(get_db),
                      user: User = Depends(get_current_user)):
    """Scan the transcript for explicit 'Book chapter:verse' references and store them."""
    s = get_sermon_or_404(db, user, sermon_id)
    text = " ".join(seg.text for seg in s.segments)
    found = bible_service.detect_references(text)
    existing = {(r.book.lower(), r.chapter, r.verse_start, r.verse_end)
                for r in s.references}
    created = []
    for item in found:
        key = (item["book"].lower(), item["chapter"], item["verse_start"], item["verse_end"])
        if key in existing:
            continue
        ref = BibleReference(
            sermon_id=s.id, user_id=user.id, detected=True,
            book=item["book"], chapter=item["chapter"],
            verse_start=item["verse_start"], verse_end=item["verse_end"],
            note=item.get("snippet", "")[:500],
        )
        db.add(ref)
        created.append(ref)
    db.commit()
    for r in created:
        db.refresh(r)
    return list(s.references)


@router.delete("/references/{ref_id}", status_code=204)
def delete_reference(ref_id: int, db: Session = Depends(get_db),
                     user: User = Depends(get_current_user)):
    ref = db.query(BibleReference).filter(
        BibleReference.id == ref_id, BibleReference.user_id == user.id).first()
    if ref is None:
        raise HTTPException(404, "Reference not found")
    db.delete(ref)
    db.commit()


# ---------------- Insights ----------------

@router.get("/sermons/{sermon_id}/insights", response_model=InsightOut)
def get_insights(sermon_id: int, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    s = get_sermon_or_404(db, user, sermon_id)
    if s.insights is None:
        raise HTTPException(404, "No insights generated yet")
    return InsightOut(
        id=s.insights.id, sermon_id=s.id,
        payload=json.loads(s.insights.payload or "{}"),
        provider=s.insights.provider,
        generated_at=s.insights.generated_at,
        updated_at=s.insights.updated_at,
    )


@router.post("/sermons/{sermon_id}/insights", response_model=InsightOut)
async def generate_insights(sermon_id: int, db: Session = Depends(get_db),
                            user: User = Depends(get_current_user)):
    s = get_sermon_or_404(db, user, sermon_id)
    text = " ".join(seg.text for seg in s.segments).strip()
    if len(text.split()) < 20:
        raise HTTPException(400, "Not enough transcription to generate insights")
    try:
        payload, provider = await ai_service.generate_insights(text, s.title)
    except RuntimeError as e:
        raise HTTPException(503, str(e))
    if s.insights is None:
        s.insights = SermonInsights(sermon_id=s.id, user_id=user.id)
    s.insights.payload = json.dumps(payload)
    s.insights.provider = provider
    db.commit()
    db.refresh(s.insights)
    return InsightOut(
        id=s.insights.id, sermon_id=s.id, payload=payload,
        provider=provider, generated_at=s.insights.generated_at,
        updated_at=s.insights.updated_at,
    )


@router.patch("/sermons/{sermon_id}/insights", response_model=InsightOut)
def update_insights(sermon_id: int, body: InsightUpdate,
                    db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    s = get_sermon_or_404(db, user, sermon_id)
    if s.insights is None:
        raise HTTPException(404, "No insights to update")
    s.insights.payload = json.dumps(body.payload)
    db.commit()
    db.refresh(s.insights)
    return InsightOut(
        id=s.insights.id, sermon_id=s.id,
        payload=json.loads(s.insights.payload),
        provider=s.insights.provider,
        generated_at=s.insights.generated_at,
        updated_at=s.insights.updated_at,
    )


@router.get("/ai/status")
def ai_status():
    return {"provider": ai_service.ai_provider()}
