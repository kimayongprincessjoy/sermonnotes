import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import OtpToken, User, UserSettings
from ..schemas import (
    ChangePasswordIn, ForgotPasswordIn, LoginIn, MessageOut, RegisterIn,
    ResetPasswordIn, TokenOut, UserOut,
)
from ..security import (
    create_access_token, generate_otp, hash_password, verify_password,
)
from ..services import email as email_service

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _token_response(user: User) -> TokenOut:
    return TokenOut(access_token=create_access_token(user.id), token_type="bearer", user=UserOut.model_validate(user))


@router.post("/register", response_model=TokenOut, status_code=201)
def register(body: RegisterIn, db: Session = Depends(get_db)):
    email = body.email.lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(409, "An account with this email already exists")
    user = User(name=body.name.strip(), email=email, password_hash=hash_password(body.password))
    db.add(user)
    db.flush()
    db.add(UserSettings(user_id=user.id))
    db.commit()
    db.refresh(user)
    return _token_response(user)


@router.post("/login", response_model=TokenOut)
def login(body: LoginIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == body.email.lower()).first()
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "Invalid email or password")
    return _token_response(user)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.post("/change-password", response_model=MessageOut)
def change_password(body: ChangePasswordIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(400, "Current password is incorrect")
    user.password_hash = hash_password(body.new_password)
    db.commit()
    return MessageOut(detail="Password changed successfully")


@router.post("/forgot-password", response_model=MessageOut)
async def forgot_password(body: ForgotPasswordIn, db: Session = Depends(get_db)):
    email = body.email.lower()
    user = db.query(User).filter(User.email == email).first()
    if user:
        # Invalidate any unused OTPs for this email
        db.query(OtpToken).filter(OtpToken.email == email, OtpToken.used == False).update({"used": True})
        code = generate_otp()
        expires = dt.datetime.now(dt.timezone.utc) + dt.timedelta(minutes=10)
        db.add(OtpToken(user_id=user.id, email=email, code=code, expires_at=expires))
        db.commit()
        await email_service.send_otp_email(email, code)
    # Always return success to avoid email enumeration
    return MessageOut(detail="If an account exists for that email, an OTP has been sent.")


@router.post("/reset-password", response_model=MessageOut)
def reset_password(body: ResetPasswordIn, db: Session = Depends(get_db)):
    email = body.email.lower()
    now = dt.datetime.now(dt.timezone.utc)
    token = db.query(OtpToken).filter(
        OtpToken.email == email,
        OtpToken.code == body.otp.upper(),
        OtpToken.used == False,
    ).first()
    if not token:
        raise HTTPException(400, "Invalid or expired OTP")
    if token.expires_at.replace(tzinfo=dt.timezone.utc) < now:
        raise HTTPException(400, "OTP has expired")
    user = db.get(User, token.user_id)
    if user is None:
        raise HTTPException(400, "Invalid OTP")
    user.password_hash = hash_password(body.new_password)
    token.used = True
    db.commit()
    return MessageOut(detail="Password has been reset. You can now log in.")


@router.delete("/account", status_code=204)
def delete_account(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    import os
    from ..config import AUDIO_DIR

    # Delete user's audio files
    user_audio_dir = AUDIO_DIR / str(user.id)
    if user_audio_dir.exists():
        for f in user_audio_dir.iterdir():
            try:
                os.remove(f)
            except OSError:
                pass
        try:
            user_audio_dir.rmdir()
        except OSError:
            pass

    # Delete user (cascade will delete related records)
    db.delete(user)
    db.commit()
