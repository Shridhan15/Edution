# backend/seed_teacher.py

import asyncio
from dotenv import load_dotenv

load_dotenv()

from sqlalchemy import select
from database import AsyncSessionLocal
from models import Organization, Teacher, User
from core.security import hash_password


async def seed_teacher(email: str, password: str, full_name: str = "Admin Teacher"):
    email = email.strip().lower()
    async with AsyncSessionLocal() as db:
        existing_user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
        if existing_user:
            print(f"User {email} already exists.")
            return

        org = (await db.execute(select(Organization).limit(1))).scalar_one_or_none()
        if not org:
            print("No organization found. Create an organization first.")
            return

        user = User(
            email=email,
            password_hash=hash_password(password),
            role="TEACHER",
            organization_id=org.id,
            is_active=True,
            must_change_password=False,
        )
        db.add(user)
        await db.flush()  # populates user.id

        # Link to existing Teacher row if email matches, otherwise create one
        teacher = (await db.execute(select(Teacher).where(Teacher.email == email))).scalar_one_or_none()
        if teacher:
            teacher.user_id = user.id
        else:
            teacher = Teacher(
                organization_id=org.id,
                full_name=full_name,
                email=email,
                user_id=user.id,
            )
            db.add(teacher)

        await db.commit()
        print(f"Teacher account ready: {email} (teacher_id={teacher.id})")


if __name__ == "__main__":
    asyncio.run(seed_teacher("teacher@example.com", "Teacher@123", "Piya"))
