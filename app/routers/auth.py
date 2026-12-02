import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import PasswordResetToken, User, UserSettings
from ..schemas import (
    ChangePasswordIn, ForgotPasswordIn, LoginIn, MessageOut, RegisterIn,
    ResetPasswordIn, TokenOut, UserOut,
)
from ..security import (
    create_access_token, create_reset_token, hash_password, verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _token_response(user: User) -> TokenOut:
    return TokenOut(access_token=create_access_token(user.id), user=UserOut.model_validate(user))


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
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")
    return _token_response(user)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.post("/change-password", response_model=MessageOut)
def change_password(body: ChangePasswordIn, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(400, "Current password is incorrect")
    user.password_hash = hash_password(body.new_password)
    db.commit()
    return MessageOut(detail="Password updated")


@router.post("/forgot-password", response_model=MessageOut)
def forgot_password(body: ForgotPasswordIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == body.email.lower()).first()
    if user:
        token = create_reset_token()
        db.add(PasswordResetToken(
            user_id=user.id, token=token,
            expires_at=dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=1),
        ))
        db.commit()
        # No email service is configured; in development the token is logged.
        # Wire an email provider here for production.
        print(f"[password-reset] user_id={user.id} token={token}")
    # Always return success to avoid email enumeration
    return MessageOut(detail="If an account exists for that email, a reset link has been sent.")


@router.post("/reset-password", response_model=MessageOut)
def reset_password(body: ResetPasswordIn, db: Session = Depends(get_db)):
    record = db.query(PasswordResetToken).filter(
        PasswordResetToken.token == body.token,
        PasswordResetToken.used == False,  # noqa: E712
    ).first()
    now = dt.datetime.now(dt.timezone.utc)
    if record is None or record.expires_at.replace(tzinfo=dt.timezone.utc) < now:
        raise HTTPException(400, "Invalid or expired reset token")
    user = db.get(User, record.user_id)
    if user is None:
        raise HTTPException(400, "Invalid reset token")
    user.password_hash = hash_password(body.new_password)
    record.used = True
    db.commit()
    return MessageOut(detail="Password has been reset. You can now log in.")
