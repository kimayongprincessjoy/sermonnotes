import datetime as dt

from sqlalchemy import (
    Boolean, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def utcnow():
    return dt.datetime.now(dt.timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(500))
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

    settings: Mapped["UserSettings"] = relationship(back_populates="user", uselist=False)


class UserSettings(Base):
    __tablename__ = "user_settings"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    theme: Mapped[str] = mapped_column(String(10), default="light")
    ai_provider: Mapped[str] = mapped_column(String(20), default="auto")
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)

    user: Mapped[User] = relationship(back_populates="settings")


class Sermon(Base):
    __tablename__ = "sermons"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    title: Mapped[str] = mapped_column(String(300), default="Untitled Sermon")
    preacher: Mapped[str] = mapped_column(String(200), default="")
    location: Mapped[str] = mapped_column(String(300), default="")
    service_type: Mapped[str] = mapped_column(String(50), default="Sunday Service")
    service_date: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)
    duration_seconds: Mapped[float] = mapped_column(Float, default=0.0)
    audio_path: Mapped[str] = mapped_column(String(500), default="")
    status: Mapped[str] = mapped_column(String(20), default="completed")  # recording|completed
    archived: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)

    segments: Mapped[list["TranscriptionSegment"]] = relationship(
        back_populates="sermon", cascade="all, delete-orphan", order_by="TranscriptionSegment.seq"
    )
    notes: Mapped[list["SermonNote"]] = relationship(
        back_populates="sermon", cascade="all, delete-orphan"
    )
    bookmarks: Mapped[list["SermonBookmark"]] = relationship(
        back_populates="sermon", cascade="all, delete-orphan", order_by="SermonBookmark.timestamp_ms"
    )
    references: Mapped[list["BibleReference"]] = relationship(
        back_populates="sermon", cascade="all, delete-orphan"
    )
    insights: Mapped["SermonInsights"] = relationship(
        back_populates="sermon", uselist=False, cascade="all, delete-orphan"
    )


class TranscriptionSegment(Base):
    __tablename__ = "transcription_segments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    sermon_id: Mapped[int] = mapped_column(ForeignKey("sermons.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    seq: Mapped[int] = mapped_column(Integer, default=0)
    start_ms: Mapped[int] = mapped_column(Integer, default=0)
    end_ms: Mapped[int] = mapped_column(Integer, default=0)
    text: Mapped[str] = mapped_column(Text, default="")
    source: Mapped[str] = mapped_column(String(30), default="webspeech")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

    sermon: Mapped[Sermon] = relationship(back_populates="segments")


class SermonNote(Base):
    __tablename__ = "sermon_notes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    sermon_id: Mapped[int] = mapped_column(ForeignKey("sermons.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    kind: Mapped[str] = mapped_column(String(20), default="note")  # note | reflection
    title: Mapped[str] = mapped_column(String(300), default="")
    content: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)

    sermon: Mapped[Sermon] = relationship(back_populates="notes")


class SermonBookmark(Base):
    __tablename__ = "sermon_bookmarks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    sermon_id: Mapped[int] = mapped_column(ForeignKey("sermons.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    timestamp_ms: Mapped[int] = mapped_column(Integer, default=0)
    label: Mapped[str] = mapped_column(String(100), default="Important Moment")
    comment: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

    sermon: Mapped[Sermon] = relationship(back_populates="bookmarks")


class SermonInsights(Base):
    __tablename__ = "sermon_insights"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    sermon_id: Mapped[int] = mapped_column(ForeignKey("sermons.id"), unique=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    payload: Mapped[str] = mapped_column(Text, default="{}")  # JSON
    provider: Mapped[str] = mapped_column(String(30), default="")
    generated_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)

    sermon: Mapped[Sermon] = relationship(back_populates="insights")


class BibleReference(Base):
    __tablename__ = "bible_references"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    sermon_id: Mapped[int] = mapped_column(ForeignKey("sermons.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    book: Mapped[str] = mapped_column(String(50))
    chapter: Mapped[int] = mapped_column(Integer)
    verse_start: Mapped[int] = mapped_column(Integer, default=1)
    verse_end: Mapped[int] = mapped_column(Integer, default=1)
    detected: Mapped[bool] = mapped_column(Boolean, default=False)  # auto-detected vs manual
    note: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

    sermon: Mapped[Sermon] = relationship(back_populates="references")


class FavoriteVerse(Base):
    __tablename__ = "favorite_verses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    book: Mapped[str] = mapped_column(String(50))
    chapter: Mapped[int] = mapped_column(Integer)
    verse: Mapped[int] = mapped_column(Integer)
    text: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

    __table_args__ = (UniqueConstraint("user_id", "book", "chapter", "verse", name="uq_fav_verse"),)


class OtpToken(Base):
    __tablename__ = "otp_tokens"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    email: Mapped[str] = mapped_column(String(320), index=True)
    code: Mapped[str] = mapped_column(String(10))
    expires_at: Mapped[dt.datetime] = mapped_column(DateTime)
    used: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=utcnow)

    __table_args__ = (UniqueConstraint("email", "code", "used", name="uq_otp_unused"),)
