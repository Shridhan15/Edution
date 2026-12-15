# backend/routes/auth.py

from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models import Student, Teacher, User

import schemas
from core.deps import get_current_user
from core.security import (
    clear_auth_cookies,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    set_auth_cookies,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["Auth"])


async def _build_auth_user_response(db: AsyncSession, user: User) -> schemas.AuthUserResponse:
    student_id = None
    teacher_id = None
    full_name = None

    if user.role == "STUDENT":
        res = await db.execute(select(Student).where(Student.user_id == user.id))
        student = res.scalar_one_or_none()
        if student:
            student_id = student.id
            full_name = student.full_name
    elif user.role == "TEACHER":
        res = await db.execute(select(Teacher).where(Teacher.user_id == user.id))
        teacher = res.scalar_one_or_none()
        if teacher:
            teacher_id = teacher.id
            full_name = teacher.full_name

    return schemas.AuthUserResponse(
        id=user.id,
        email=user.email,
        role=user.role,
        must_change_password=user.must_change_password,
        student_id=student_id,
        teacher_id=teacher_id,
        full_name=full_name,
    )


@router.post("/login", response_model=schemas.AuthUserResponse)
async def login(
    payload: schemas.LoginRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    email = payload.email.strip().lower()
    res = await db.execute(select(User).where(User.email == email))
    user = res.scalar_one_or_none()

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )



    if not user.is_active:
        detail = (
            "Portal disabled by teacher"
            if user.role == "STUDENT"
            else "Account is deactivated"
        )
        raise HTTPException(

            status_code=status.HTTP_403_FORBIDDEN,
            detail=detail,
        )

    access_token = create_access_token(str(user.id), user.role)
    refresh_token = create_refresh_token(str(user.id))
    set_auth_cookies(response, access_token, refresh_token)

    return await _build_auth_user_response(db, user)


@router.post("/refresh")
async def refresh_session(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    refresh_token = request.cookies.get("refresh_token")
    if not refresh_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing refresh token")

    payload = decode_token(refresh_token, expected_type="refresh")
    user = await db.get(User, UUID(payload["sub"]))
    if not user or not user.is_active:
        clear_auth_cookies(response)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid user")

    new_access = create_access_token(str(user.id), user.role)
    new_refresh = create_refresh_token(str(user.id))
    set_auth_cookies(response, new_access, new_refresh)
    return {"status": "refreshed"}


@router.post("/logout")
async def logout(response: Response):
    clear_auth_cookies(response)
    return {"status": "logged_out"}


@router.get("/me", response_model=schemas.AuthUserResponse)
async def get_me(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await _build_auth_user_response(db, current_user)


@router.post("/change-password")
async def change_password(
    payload: schemas.ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )
    if len(payload.new_password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be at least 6 characters",
        )

    current_user.password_hash = hash_password(payload.new_password)
    current_user.must_change_password = False
    await db.commit()
    return {"status": "password_updated"}
