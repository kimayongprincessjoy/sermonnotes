import datetime as dt
from typing import Any, Optional

from pydantic import BaseModel, EmailStr, Field


# ---------- Auth ----------
class RegisterIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    email: EmailStr
    password: str = Field(min_length=8, max_length=200)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserOut"


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=200)


class ForgotPasswordIn(BaseModel):
    email: EmailStr


class ResetPasswordIn(BaseModel):
    email: EmailStr
    otp: str = Field(min_length=10, max_length=10)
    new_password: str = Field(min_length=8, max_length=200)


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    created_at: dt.datetime

    model_config = {"from_attributes": True}


# ---------- Sermons ----------
class SermonIn(BaseModel):
    title: str = "Untitled Sermon"
    preacher: str = ""
    location: str = ""
    service_type: str = "Sunday Service"
    service_date: Optional[dt.datetime] = None


class SermonUpdate(BaseModel):
    title: Optional[str] = None
    preacher: Optional[str] = None
    location: Optional[str] = None
    service_type: Optional[str] = None
    service_date: Optional[dt.datetime] = None
    duration_seconds: Optional[float] = None
    archived: Optional[bool] = None
    status: Optional[str] = None


class SermonOut(BaseModel):
    id: int
    title: str
    preacher: str
    location: str
    service_type: str
    service_date: dt.datetime
    duration_seconds: float
    status: str
    archived: bool
    has_audio: bool
    segment_count: int
    word_count: int
    created_at: dt.datetime

    model_config = {"from_attributes": True}


class SermonDetail(SermonOut):
    audio_url: Optional[str] = None


# ---------- Transcription ----------
class SegmentIn(BaseModel):
    start_ms: int = 0
    end_ms: int = 0
    text: str
    source: str = "webspeech"


class SegmentBatchIn(BaseModel):
    segments: list[SegmentIn]


class SegmentUpdate(BaseModel):
    text: Optional[str] = None
    start_ms: Optional[int] = None
    end_ms: Optional[int] = None


class SegmentOut(BaseModel):
    id: int
    sermon_id: int
    seq: int
    start_ms: int
    end_ms: int
    text: str
    source: str

    model_config = {"from_attributes": True}


# ---------- Notes ----------
class NoteIn(BaseModel):
    kind: str = "note"  # note | reflection
    title: str = ""
    content: str = ""


class NoteUpdate(BaseModel):
    kind: Optional[str] = None
    title: Optional[str] = None
    content: Optional[str] = None


class NoteOut(BaseModel):
    id: int
    sermon_id: int
    kind: str
    title: str
    content: str
    created_at: dt.datetime
    updated_at: dt.datetime

    model_config = {"from_attributes": True}


# ---------- Bookmarks ----------
class BookmarkIn(BaseModel):
    timestamp_ms: int = 0
    label: str = "Important Moment"
    comment: str = ""


class BookmarkUpdate(BaseModel):
    timestamp_ms: Optional[int] = None
    label: Optional[str] = None
    comment: Optional[str] = None


class BookmarkOut(BaseModel):
    id: int
    sermon_id: int
    timestamp_ms: int
    label: str
    comment: str
    created_at: dt.datetime

    model_config = {"from_attributes": True}


# ---------- Insights ----------
class InsightUpdate(BaseModel):
    payload: dict[str, Any]


class InsightOut(BaseModel):
    id: int
    sermon_id: int
    payload: dict[str, Any]
    provider: str
    generated_at: dt.datetime
    updated_at: dt.datetime

    model_config = {"from_attributes": True}


# ---------- Bible references / favorites ----------
class BibleRefIn(BaseModel):
    book: str
    chapter: int
    verse_start: int = 1
    verse_end: int = 1
    note: str = ""


class BibleRefOut(BaseModel):
    id: int
    sermon_id: int
    book: str
    chapter: int
    verse_start: int
    verse_end: int
    detected: bool
    note: str
    created_at: dt.datetime

    model_config = {"from_attributes": True}


class FavoriteVerseIn(BaseModel):
    book: str
    chapter: int
    verse: int
    text: str = ""


class FavoriteVerseOut(BaseModel):
    id: int
    book: str
    chapter: int
    verse: int
    text: str
    created_at: dt.datetime

    model_config = {"from_attributes": True}


# ---------- Settings ----------
class ProfileIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)


class SettingsIn(BaseModel):
    theme: Optional[str] = None
    ai_provider: Optional[str] = None


class SettingsOut(BaseModel):
    theme: str
    ai_provider: str

    model_config = {"from_attributes": True}


# ---------- Misc ----------
class MessageOut(BaseModel):
    detail: str
