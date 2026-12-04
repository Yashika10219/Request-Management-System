
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from pathlib import Path
from uuid import uuid4
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.schemas import (
    UserRegister,
    UserLogin,
    UserResponse,
    UserProfileUpdate,
    ChangePassword,
    TokenResponse,
    AdminUserCreate
)
from app.auth import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
    require_roles
)


router = APIRouter(prefix="/auth", tags=["Authentication"])
PROFILE_UPLOAD_DIR = (
    Path(__file__).resolve().parents[2]
    / "uploads"
    / "profiles"
)

PROFILE_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

MAX_PROFILE_SIZE = 2 * 1024 * 1024

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp"
}


@router.post("/register", response_model=UserResponse, status_code=201)
def register(data: UserRegister, db: Session = Depends(get_db)):

    existing_user = db.query(User).filter(
        User.email == data.email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Email already registered"
        )

    user = User(
        full_name=data.full_name,
        email=data.email,
        password=hash_password(data.password),
        role="Employee"
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return user


@router.post("/login", response_model=TokenResponse)
def login(data: UserLogin, db: Session = Depends(get_db)):

    user = db.query(User).filter(
        User.email == data.email
    ).first()

    if not user or not verify_password(data.password, user.password):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password"
        )

    token = create_access_token(user.user_id)

    return {
        "access_token": token,
        "token_type": "bearer"
    }


@router.get("/me", response_model=UserResponse)
def get_profile(
    current_user: User = Depends(get_current_user)
):
    return current_user


@router.patch("/profile", response_model=UserResponse)
def update_profile(
    data: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if data.full_name is not None:
        current_user.full_name = data.full_name

    db.commit()
    db.refresh(current_user)

    return current_user
@router.patch("/change-password")
def change_password(
    data: ChangePassword,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not verify_password(
        data.current_password,
        current_user.password
    ):
        raise HTTPException(
            status_code=400,
            detail="Current password is incorrect"
        )

    if data.current_password == data.new_password:
        raise HTTPException(
            status_code=400,
            detail="New password must be different"
        )

        current_user.password = hash_password(data.new_password)

    db.commit()

    return {"message": "Password changed successfully"}


@router.post("/profile/photo", response_model=UserResponse)
async def upload_profile_photo(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Only JPG, PNG and WEBP images are allowed"
        )

    content = await file.read(MAX_PROFILE_SIZE + 1)

    if len(content) > MAX_PROFILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail="Image size must not exceed 2 MB"
        )

    valid_image = (
        content.startswith(b"\xff\xd8\xff")
        if file.content_type == "image/jpeg"
        else content.startswith(b"\x89PNG\r\n\x1a\n")
        if file.content_type == "image/png"
        else (
            content.startswith(b"RIFF")
            and content[8:12] == b"WEBP"
        )
    )

    if not valid_image:
        raise HTTPException(
            status_code=400,
            detail="Invalid image file"
        )

    extension = ALLOWED_IMAGE_TYPES[file.content_type]
    saved_name = f"{uuid4().hex}{extension}"
    destination = PROFILE_UPLOAD_DIR / saved_name

    destination.write_bytes(content)

    old_image = current_user.profile_image
    current_user.profile_image = f"/uploads/profiles/{saved_name}"

    try:
        db.commit()
        db.refresh(current_user)
    except Exception:
        db.rollback()
        destination.unlink(missing_ok=True)
        raise HTTPException(
            status_code=500,
            detail="Unable to save profile photo"
        )

    if old_image and old_image.startswith("/uploads/profiles/"):
        old_name = Path(old_image).name
        old_file = PROFILE_UPLOAD_DIR / old_name
        old_file.unlink(missing_ok=True)

    return current_user
@router.post(
    "/admin/create-user",
    response_model=UserResponse,
    status_code=201
)
def admin_create_user(
    data: AdminUserCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles("Admin"))
):
    existing_user = db.query(User).filter(
        User.email == data.email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Email already registered"
        )

    user = User(
        full_name=data.full_name,
        email=data.email,
        password=hash_password(data.password),
        role=data.role
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return user
