from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

import schemas
from database import get_db
from core.deps import require_role, require_teacher_or_self
from services import test_service
from services.material_service import query_material_chunks

router = APIRouter(prefix="/api/tests", tags=["Tests"])
teacher_only = Depends(require_role("TEACHER"))
teacher_or_self = Depends(require_teacher_or_self)


@router.get(
    "/batch/{batch_id}",
    response_model=List[schemas.TestSummaryResponse],
    dependencies=[teacher_only],
)
async def list_batch_tests(batch_id: UUID, db: AsyncSession = Depends(get_db)):
    return await test_service.list_batch_tests(db, batch_id)


@router.post(
    "/batch/{batch_id}/generate",
    response_model=schemas.TestDetailResponse,
    dependencies=[teacher_only],
)
async def generate_test(
    batch_id: UUID,
    payload: schemas.TestGenerateRequest,
    db: AsyncSession = Depends(get_db),
):
    return await test_service.generate_test_draft(
        db, batch_id, payload, query_material_chunks
    )


@router.get(
    "/{test_id}",
    response_model=schemas.TestDetailResponse,
    dependencies=[teacher_only],
)
async def get_test(test_id: UUID, db: AsyncSession = Depends(get_db)):
    return await test_service.get_test_detail(db, test_id)


@router.patch(
    "/{test_id}/questions/{question_id}",
    response_model=schemas.TestQuestionResponse,
    dependencies=[teacher_only],
)
async def update_question(
    test_id: UUID,
    question_id: UUID,
    payload: schemas.TestQuestionUpdate,
    db: AsyncSession = Depends(get_db),
):
    return await test_service.update_question(db, test_id, question_id, payload)


@router.post(
    "/{test_id}/questions/{question_id}/revise",
    response_model=schemas.TestQuestionResponse,
    dependencies=[teacher_only],
)
async def revise_question(
    test_id: UUID,
    question_id: UUID,
    payload: schemas.TestQuestionReviseRequest,
    db: AsyncSession = Depends(get_db),
):
    return await test_service.revise_question_with_ai(
        db, test_id, question_id, payload.instruction, query_material_chunks
    )


@router.delete(
    "/{test_id}/questions/{question_id}",
    dependencies=[teacher_only],
)
async def delete_question(
    test_id: UUID,
    question_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    await test_service.delete_question(db, test_id, question_id)
    return {"status": "deleted"}


@router.post(
    "/{test_id}/publish",
    response_model=schemas.TestDetailResponse,
    dependencies=[teacher_only],
)
async def publish_test(test_id: UUID, db: AsyncSession = Depends(get_db)):
    return await test_service.publish_test(db, test_id)


@router.get("/{test_id}/results", dependencies=[teacher_only])
async def get_results(test_id: UUID, db: AsyncSession = Depends(get_db)):
    return await test_service.get_test_results(db, test_id)


@router.put("/{test_id}/results", dependencies=[teacher_only])
async def save_results(
    test_id: UUID,
    payload: schemas.BulkMarksUpdateRequest,
    db: AsyncSession = Depends(get_db),
):
    return await test_service.update_bulk_marks(db, test_id, payload)


@router.delete("/{test_id}", dependencies=[teacher_only])
async def delete_test(test_id: UUID, db: AsyncSession = Depends(get_db)):
    await test_service.delete_test(db, test_id)
    return {"status": "deleted"}


@router.get(
    "/student/{student_id}",
    response_model=list[schemas.StudentTestResultResponse],
    dependencies=[teacher_or_self],
)
async def get_student_tests(
    student_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    return await test_service.get_student_test_results(db, student_id)


@router.post(
    "/{test_id}/results/{student_id}/remedial",
    response_model=schemas.StudentRemedialSheetResponse,
    dependencies=[teacher_or_self],
)
async def get_student_remedial_sheet(
    test_id: UUID,
    student_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    return await test_service.get_or_generate_student_remedial_sheet(
        db, test_id, student_id, query_material_chunks
    )
