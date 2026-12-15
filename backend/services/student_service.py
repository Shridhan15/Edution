from click import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
import models
import schemas
import secrets
import string
from fastapi import HTTPException, UploadFile,status
from services import storage_service
from core.security import hash_password

async def get_default_organization(db: AsyncSession):
    # Grab the first organization in the database
    result = await db.execute(select(models.Organization).limit(1))
    org = result.scalars().first()
    
    # If none exists yet, automatically create one
    if not org:
        org = models.Organization(name="EduNova Default Center")
        db.add(org)
        await db.commit()
        await db.refresh(org)
        
    return org

async def create_student(db: AsyncSession, student: schemas.StudentCreate):
    # 1. Get the default organization automatically
    org = await get_default_organization(db)
    
    # 2. Convert incoming data to a dictionary and inject the organization_id
    student_data = student.model_dump()
    student_data["organization_id"] = org.id
    
    # 3. Save to database
    new_student = models.Student(**student_data)
    db.add(new_student)
    await db.commit()
    await db.refresh(new_student)
    return new_student

async def get_all_students(db: AsyncSession):
    result = await db.execute(select(models.Student))
    return result.scalars().all()



async def get_student_by_id(db: AsyncSession, student_id: str):
    result = await db.execute(
        select(models.Student).where(models.Student.id == student_id)
    )
    student = result.scalars().first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    if student.user_id:
        user_result = await db.execute(
            select(models.User.is_active).where(models.User.id == student.user_id)
        )
        student.portal_active = user_result.scalar_one_or_none()
    else:
        student.portal_active = None

    return student


async def update_student(db: AsyncSession, student_id: str, student_update: schemas.StudentUpdate):
    student = await get_student_by_id(db, student_id)
    
    update_data = student_update.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(student, field, value)
        
    await db.commit()
    await db.refresh(student)
    return student




async def update_student_photo(db: AsyncSession, student_id: str, file: UploadFile):
    student = await get_student_by_id(db, student_id)
    photo_url = await storage_service.upload_student_photo(student_id, file)
    
    student.photo_url = photo_url
    await db.commit()
    await db.refresh(student)
    return student


async def delete_student(db: AsyncSession, student_id: str):
    student = await get_student_by_id(db, student_id)

    await db.delete(student)
    await db.commit()

    # Best-effort cleanup of storage files so a storage hiccup doesn't break the response
    try:
        storage_service.delete_student_folder(student_id)
    except Exception as e:
        print(f"Warning: failed to clean up storage for student {student_id}: {e}")


async def get_student_profile(db: AsyncSession, student_id: str):
    student = await get_student_by_id(db, student_id)

    batches_stmt = (
        select(models.Batch)
        .join(models.BatchStudent, models.BatchStudent.batch_id == models.Batch.id)
        .where(models.BatchStudent.student_id == student_id)
        .order_by(models.Batch.start_time)
    )
    batches_result = await db.execute(batches_stmt)
    batches = batches_result.scalars().all()

    return {
        "id": student.id,
        "organization_id": student.organization_id,
        "class_id": student.class_id,
        "full_name": student.full_name,
        "parent_name": student.parent_name,
        "parent_phone": student.parent_phone,
        "status": student.status,
        "joining_date": student.joining_date,
        "photo_url": student.photo_url,
        "created_at": student.created_at,
        "user_id": student.user_id,
        "portal_active": student.portal_active,
        "batches": batches,
    }



def _generate_temp_password(length: int = 10) -> str:
    alphabet = string.ascii_letters + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(length))


async def enable_student_portal(db: AsyncSession, student_id: str, email: str):
    try:
        sid = UUID(student_id)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid student ID")

    student = await db.get(models.Student, sid)
    if not student:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")

    if student.user_id is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Portal access is already enabled for this student",
        )

    normalized_email = email.strip().lower()
    existing_user = (
        await db.execute(select(models.User).where(models.User.email == normalized_email))
    ).scalar_one_or_none()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    temp_password = _generate_temp_password()
    user = models.User(
        organization_id=student.organization_id,
        email=normalized_email,
        password_hash=hash_password(temp_password),
        role="STUDENT",
        is_active=True,
        must_change_password=True,
    )
    db.add(user)
    await db.flush()  # populates user.id

    student.user_id = user.id
    await db.commit()

    return {
        "student_id": student.id,
        "email": normalized_email,
        "temp_password": temp_password,
        "message": "Student portal account created. Share these credentials with the student.",
    }



async def reset_student_portal_password(db: AsyncSession, student_id: str):
    result = await db.execute(
        select(models.Student).where(models.Student.id == student_id)
    )
    student = result.scalar_one_or_none()
    if not student or not student.user_id:
        raise HTTPException(
            status_code=404, detail="Student portal account not found"
        )

    

    user_result = await db.execute(
        select(models.User).where(models.User.id == student.user_id)
    )
    user = user_result.scalar_one_or_none()

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Re-enable the student's portal before resetting their password",
        )

    if not user:
        raise HTTPException(status_code=404, detail="Linked user not found")

    temp_password = secrets.token_urlsafe(8)
    user.password_hash = hash_password(temp_password)
    user.must_change_password = True

    await db.commit()
    return {"email": user.email, "temp_password": temp_password}



async def toggle_student_portal_status(
    db: AsyncSession, student_id: str, is_active: bool
):
    result = await db.execute(
        select(models.Student).where(models.Student.id == student_id)
    )
    student = result.scalar_one_or_none()
    if not student or not student.user_id:
        raise HTTPException(
            status_code=404, detail="Student portal account not found"
        )

    user_result = await db.execute(
        select(models.User).where(models.User.id == student.user_id)
    )
    user = user_result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Linked user not found")

    user.is_active = is_active
    await db.commit()
    return {
        "student_id": student.id,
        "user_id": user.id,
        "is_active": user.is_active,
    }