# backend/routes/students.py

from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import APIRouter, Depends, UploadFile, File, status
from database import get_db
from core.deps import require_role, require_teacher_or_self
import schemas
from services import student_service

router = APIRouter(prefix="/api/students", tags=["Students"])
teacher_only = Depends(require_role("TEACHER"))


@router.post("/", response_model=schemas.StudentResponse, dependencies=[teacher_only])
async def create_student(student: schemas.StudentCreate, db: AsyncSession = Depends(get_db)):
    return await student_service.create_student(db, student)


@router.get("/", response_model=list[schemas.StudentResponse], dependencies=[teacher_only])
async def get_students(db: AsyncSession = Depends(get_db)):
    return await student_service.get_all_students(db)


@router.get(
    "/{student_id}",
    response_model=schemas.StudentDetailResponse,
    dependencies=[Depends(require_teacher_or_self)],
)
async def get_student(student_id: str, db: AsyncSession = Depends(get_db)):
    return await student_service.get_student_profile(db, student_id)


@router.patch("/{student_id}", response_model=schemas.StudentResponse, dependencies=[teacher_only])
async def update_student(
    student_id: str,
    student_update: schemas.StudentUpdate,
    db: AsyncSession = Depends(get_db),
):
    return await student_service.update_student(db, student_id, student_update)


@router.post("/{student_id}/photo", response_model=schemas.StudentResponse, dependencies=[teacher_only])
async def upload_photo(
    student_id: str,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
):
    return await student_service.update_student_photo(db, student_id, file)


@router.post(
    "/{student_id}/enable-portal",
    response_model=schemas.EnablePortalResponse,
    dependencies=[teacher_only],
)
async def enable_portal(
    student_id: str,
    payload: schemas.EnablePortalRequest,
    db: AsyncSession = Depends(get_db),
):
    return await student_service.enable_student_portal(db, student_id, payload.email)


@router.delete("/{student_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[teacher_only])
async def delete_student(student_id: str, db: AsyncSession = Depends(get_db)):
    await student_service.delete_student(db, student_id)



@router.post(
    "/{student_id}/reset-password",
    response_model=schemas.ResetPasswordResponse,
    dependencies=[Depends(require_role("TEACHER"))],
)
async def reset_student_password(
    student_id: str,
    db: AsyncSession = Depends(get_db),
):
    return await student_service.reset_student_portal_password(db, student_id)


@router.patch(
    "/{student_id}/portal-status",
    response_model=schemas.PortalStatusResponse,
    dependencies=[Depends(require_role("TEACHER"))],
)
async def update_student_portal_status(
    student_id: str,
    payload: schemas.PortalStatusUpdate,
    db: AsyncSession = Depends(get_db),
):
    return await student_service.toggle_student_portal_status(
        db, student_id, payload.is_active
    )
