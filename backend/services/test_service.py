from datetime import datetime, timezone
from typing import List, Optional
from uuid import UUID
import asyncio


from fastapi import HTTPException
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

import models
import schemas
from services import test_ai_service


# ---------------------------------------------------------------------------
# 1. Pinecone Retrieval Adapter
# ---------------------------------------------------------------------------

async def _retrieve_chunks_for_materials(
    db: AsyncSession,
    material_selections: List[schemas.MaterialTopicSelection],
    query_pinecone_fn,
) -> List[dict]:
    """
    Retrieves chunks in balanced patches:
    - Focused mode (selected_topics): queries each chosen topic/subtopic (top_k=3).
    - All Topics mode: queries every outline topic across the chapter (top_k=2).
    - Interleaves results round-robin so no single material or topic starves the token budget.
    """
    material_ids = [m.material_id for m in material_selections]
    stmt = select(models.Material).where(models.Material.id.in_(material_ids))
    materials_by_id = {m.id: m for m in (await db.execute(stmt)).scalars().all()}

    # Each bucket holds the ranked chunks for one (material, topic) pair
    topic_buckets: List[List[dict]] = []

    for sel in material_selections:
        mat = materials_by_id.get(sel.material_id)
        if not mat:
            continue

        if sel.selected_topics:
            # Teacher explicitly picked topics/subtopics from the outline
            topics = sel.selected_topics
            top_k = 3
        else:
            # "All Topics": cover the entire outline evenly
            raw_topics = mat.extracted_topics or []
            topics = [
                t.get("title") if isinstance(t, dict) else str(t)
                for t in raw_topics
            ] or [mat.title]
            top_k = 2

        for topic in topics:
            matches = await query_pinecone_fn(
                query_text=f"{mat.title} - {topic}",
                material_id=str(mat.id),
                top_k=top_k,
            )
            bucket = [
                {
                    "id": match.get("id"),
                    "material_id": str(mat.id),
                    "title": mat.title,
                    "topic": topic,
                    "text": match.get("text", ""),
                }
                for match in matches
            ]
            if bucket:
                topic_buckets.append(bucket)

    # Round-robin interleave: 1st chunk from every bucket, then 2nd, then 3rd...
    interleaved: List[dict] = []
    max_depth = max((len(b) for b in topic_buckets), default=0)
    for depth in range(max_depth):
        for bucket in topic_buckets:
            if depth < len(bucket):
                interleaved.append(bucket[depth])

    return interleaved



# ---------------------------------------------------------------------------
# 2. Generate Test Draft (RAG + Groq)
# ---------------------------------------------------------------------------

async def generate_test_draft(
    db: AsyncSession,
    batch_id: UUID,
    payload: schemas.TestGenerateRequest,
    query_pinecone_fn,
) -> models.Test:
    batch = await db.get(models.Batch, batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")

    class_name = "General"
    if getattr(batch, "class_id", None):
        cls = await db.get(models.Class, batch.class_id)
        if cls:
            class_name = cls.name

    chunks = await _retrieve_chunks_for_materials(db, payload.materials, query_pinecone_fn)
    if not chunks:
        raise HTTPException(
            status_code=400,
            detail="No indexed content found in Pinecone for the selected materials.",
        )

    ai_paper = await test_ai_service.generate_test_questions(
        batch_id=str(batch_id),
        class_name=class_name,
        difficulty=payload.difficulty,
        sections=[s.model_dump() for s in payload.sections],
        chunks=chunks,
        additional_notes=payload.additional_notes,
    )

    valid_material_ids = {str(m.material_id) for m in payload.materials}
    total_marks = sum(q.marks for q in ai_paper.questions)

    test = models.Test(
        batch_id=batch_id,
        title=payload.title,
        test_date=payload.test_date,
        duration_minutes=payload.duration_minutes,
        total_marks=total_marks,
        difficulty=payload.difficulty,
        instructions=payload.instructions,
        source_material_ids=[m.material_id for m in payload.materials],
        blueprint=payload.model_dump(mode="json"),
        status="DRAFT",
    )
    db.add(test)
    await db.flush()

    for q in ai_paper.questions:
        src_mat_id = (
            UUID(q.source_material_id)
            if q.source_material_id in valid_material_ids
            else payload.materials[0].material_id
        )
        db.add(
            models.TestQuestion(
                test_id=test.id,
                section=q.section,
                question_order=q.question_order,
                question_type=q.question_type,
                question_text=q.question_text,
                options=q.options,
                correct_answer=q.correct_answer,
                explanation=q.explanation,
                marking_scheme=(
                    [step.model_dump() for step in q.marking_scheme]
                    if q.marking_scheme
                    else None
                ),
                marks=q.marks,
                topic_tag=q.topic_tag,
                source_material_id=src_mat_id,
            )
        )

    await db.commit()
    return await get_test_detail(db, test.id)


# ---------------------------------------------------------------------------
# 3. Read Tests (Batch List & Full Paper Detail)
# ---------------------------------------------------------------------------

async def list_batch_tests(db: AsyncSession, batch_id: UUID) -> List[dict]:
    stmt = (
        select(models.Test)
        .where(models.Test.batch_id == batch_id)
        .options(selectinload(models.Test.questions), selectinload(models.Test.results))
        .order_by(models.Test.created_at.desc())
    )
    tests = (await db.execute(stmt)).scalars().all()

    summaries = []
    for t in tests:
        total_students = len(t.results)
        graded_count = sum(1 for r in t.results if r.status in ("GRADED", "ABSENT"))
        summaries.append(
            {
                "id": t.id,
                "batch_id": t.batch_id,
                "title": t.title,
                "test_date": t.test_date,
                "duration_minutes": t.duration_minutes,
                "total_marks": float(t.total_marks),
                "difficulty": t.difficulty,
                "status": t.status,
                "question_count": len(t.questions),
                "graded_count": graded_count,
                "total_students": total_students,
                "created_at": t.created_at,
            }
        )
    return summaries


async def get_test_detail(db: AsyncSession, test_id: UUID) -> models.Test:
    stmt = (
        select(models.Test)
        .where(models.Test.id == test_id)
        .options(selectinload(models.Test.questions))
    )
    test = (await db.execute(stmt)).scalar_one_or_none()
    if not test:
        raise HTTPException(status_code=404, detail="Test not found")
    return test


# ---------------------------------------------------------------------------
# 4. Edit, Delete, or AI-Revise a Single Question
# ---------------------------------------------------------------------------

async def _recalculate_total_marks(db: AsyncSession, test_id: UUID) -> None:
    total = (
        await db.execute(
            select(func.coalesce(func.sum(models.TestQuestion.marks), 0)).where(
                models.TestQuestion.test_id == test_id
            )
        )
    ).scalar_one()
    test = await db.get(models.Test, test_id)
    if test:
        test.total_marks = total


async def update_question(
    db: AsyncSession,
    test_id: UUID,
    question_id: UUID,
    payload: schemas.TestQuestionUpdate,
) -> models.TestQuestion:
    q = await db.get(models.TestQuestion, question_id)
    if not q or q.test_id != test_id:
        raise HTTPException(status_code=404, detail="Question not found")

    updates = payload.model_dump(exclude_unset=True)
    if "marking_scheme" in updates and updates["marking_scheme"] is not None:
        updates["marking_scheme"] = [
            s.model_dump() if hasattr(s, "model_dump") else s
            for s in updates["marking_scheme"]
        ]

    for field, value in updates.items():
        setattr(q, field, value)

    await db.flush()
    if "marks" in updates:
        await _recalculate_total_marks(db, test_id)

    await db.commit()
    await db.refresh(q)
    return q


async def delete_question(db: AsyncSession, test_id: UUID, question_id: UUID) -> None:
    q = await db.get(models.TestQuestion, question_id)
    if not q or q.test_id != test_id:
        raise HTTPException(status_code=404, detail="Question not found")

    await db.delete(q)
    await db.flush()
    await _recalculate_total_marks(db, test_id)
    await db.commit()


async def revise_question_with_ai(
    db: AsyncSession,
    test_id: UUID,
    question_id: UUID,
    instruction: str,
    query_pinecone_fn,
) -> models.TestQuestion:
    test = await get_test_detail(db, test_id)
    target = next((q for q in test.questions if q.id == question_id), None)
    if not target:
        raise HTTPException(status_code=404, detail="Question not found")

    mat_id = target.source_material_id or (
        test.source_material_ids[0] if test.source_material_ids else None
    )
    chunks = []
    if mat_id:
        query_text = f"{target.topic_tag or ''} {instruction}".strip()
        matches = await query_pinecone_fn(
            query_text=query_text,
            material_id=str(mat_id),
            top_k=2,  # 2 targeted chunks are enough for 1 question
        )
        chunks = [{"text": m.get("text", "")} for m in matches]

    # Only include short stems from the same topic (or same material if untagged)
    same_topic_stems = [
        q.question_text[:80].replace("\n", " ")
        for q in test.questions
        if q.id != question_id
        and (
            (target.topic_tag and q.topic_tag == target.topic_tag)
            or (not target.topic_tag and q.source_material_id == target.source_material_id)
        )
    ]

    current_q_dict = {
        "question_text": target.question_text,
        "options": target.options,
        "correct_answer": target.correct_answer,
        "explanation": target.explanation,
        "marking_scheme": target.marking_scheme,
        "marks": float(target.marks),
        "topic_tag": target.topic_tag,
    }

    revised = await test_ai_service.revise_single_question(
        test_id=str(test_id),
        question_id=str(question_id),
        question_type=target.question_type,
        current_question=current_q_dict,
        teacher_instruction=instruction,
        same_topic_stems=same_topic_stems,
        chunks=chunks,
    )

    target.question_text = revised.question_text
    target.options = revised.options
    target.correct_answer = revised.correct_answer
    target.explanation = revised.explanation
    target.marking_scheme = (
        [step.model_dump() for step in revised.marking_scheme]
        if revised.marking_scheme
        else None
    )
    target.marks = revised.marks
    target.topic_tag = revised.topic_tag

    await db.flush()
    await _recalculate_total_marks(db, test_id)
    await db.commit()
    await db.refresh(target)
    return target



# ---------------------------------------------------------------------------
# 5. Publish Test (Snapshot Roster) & Bulk Marks Entry
# ---------------------------------------------------------------------------

async def publish_test(db: AsyncSession, test_id: UUID) -> models.Test:
    test = await get_test_detail(db, test_id)
    if test.status != "DRAFT":
        raise HTTPException(status_code=400, detail="Test is already published")
    if not test.questions:
        raise HTTPException(status_code=400, detail="Cannot publish a test with no questions")

    # Fetch currently enrolled students for this batch
    # (Adjust `models.BatchStudent` if your enrollment model has a different name)
    stmt = select(models.BatchStudent.student_id).where(
        models.BatchStudent.batch_id == test.batch_id
    )
    student_ids = (await db.execute(stmt)).scalars().all()

    for sid in student_ids:
        db.add(
            models.TestResult(
                test_id=test.id,
                student_id=sid,
                marks_obtained=None,
                status="PENDING",
            )
        )

    test.status = "PUBLISHED"
    await db.commit()
    return await get_test_detail(db, test.id)


async def get_test_results(db: AsyncSession, test_id: UUID) -> List[dict]:
    stmt = (
        select(models.TestResult, models.Student)
        .join(models.Student, models.TestResult.student_id == models.Student.id)
        .where(models.TestResult.test_id == test_id)
        .order_by(models.Student.full_name.asc())
    )
    rows = (await db.execute(stmt)).all()
    return [
        {
            "id": r.id,
            "test_id": r.test_id,
            "student_id": r.student_id,
            "student_name": s.full_name,
            "marks_obtained": float(r.marks_obtained) if r.marks_obtained is not None else None,
            "status": r.status,
            "remarks": r.remarks,
            "graded_at": r.graded_at,
            "missed_question_ids": r.missed_question_ids or []
        }
        for r, s in rows
    ]


async def update_bulk_marks(
    db: AsyncSession,
    test_id: UUID,
    payload: schemas.BulkMarksUpdateRequest,
) -> List[dict]:
    test = await db.get(models.Test, test_id)
    if not test:
        raise HTTPException(status_code=404, detail="Test not found")

    stmt = select(models.TestResult).where(models.TestResult.test_id == test_id)
    existing = {r.student_id: r for r in (await db.execute(stmt)).scalars().all()}
    now = datetime.now(timezone.utc)

    for entry in payload.results:
        row = existing.get(entry.student_id)
        if not row:
            continue
        row.status = entry.status
        row.marks_obtained = None if entry.status != "GRADED" else entry.marks_obtained
        row.remarks = entry.remarks
        row.graded_at = now if entry.status in ("GRADED", "ABSENT") else None
        row.missed_question_ids = (
            [str(qid) for qid in dict.fromkeys(entry.missed_question_ids)]
            if entry.status == "GRADED" and entry.missed_question_ids
            else None
        )

    await db.flush()

    # Flip test to GRADED once no PENDING rows remain (or back to PUBLISHED if edited to PENDING)
    all_done = all(r.status in ("GRADED", "ABSENT") for r in existing.values())
    if existing and all_done:
        test.status = "GRADED"
    elif test.status == "GRADED":
        test.status = "PUBLISHED"

    await db.commit()
    return await get_test_results(db, test_id)



async def delete_test(db: AsyncSession, test_id: UUID) -> None:
    test = await db.get(models.Test, test_id)
    if not test:
        raise HTTPException(status_code=404, detail="Test not found")
    await db.delete(test)
    await db.commit()


async def get_student_test_results(
    db: AsyncSession, student_id: UUID
) -> list[dict]:
    stmt = (
        select(
            models.TestResult,
            models.Test,
            models.Batch.name.label("batch_name"),
        )
        .join(models.Test, models.Test.id == models.TestResult.test_id)
        .join(models.Batch, models.Batch.id == models.Test.batch_id)
        .where(
            models.TestResult.student_id == student_id,
            models.Test.status != "DRAFT",
        )
        .order_by(
            models.Test.test_date.desc().nullslast(),
            models.Test.created_at.desc(),
        )
    )
    rows = (await db.execute(stmt)).all()

    output = []
    for result, test, batch_name in rows:
        total = float(test.total_marks or 0)
        obtained = (
            float(result.marks_obtained)
            if result.marks_obtained is not None
            else None
        )
        pct = (
            round((obtained / total) * 100, 1)
            if (obtained is not None and total > 0)
            else None
        )
        output.append(
            {
                "result_id": result.id,
                "test_id": test.id,
                "test_title": test.title,
                "test_date": test.test_date,
                "batch_id": test.batch_id,
                "batch_name": batch_name,
                "total_marks": total,
                "marks_obtained": obtained,
                "percentage": pct,
                "status": result.status,
                "remarks": result.remarks,
                "graded_at": result.graded_at,
                "missed_question_ids": result.missed_question_ids or []
            }
        )
    return output




async def get_or_generate_student_remedial_sheet(
    db: AsyncSession,
    test_id: UUID,
    student_id: UUID,
    query_chunks_fn,
) -> dict:
    # 1. Fetch TestResult + Test + Batch + Student
    stmt = (
        select(
            models.TestResult,
            models.Test,
            models.Batch.name.label("batch_name"),
            models.Student.full_name.label("student_name"),
        )
        .join(models.Test, models.Test.id == models.TestResult.test_id)
        .join(models.Batch, models.Batch.id == models.Test.batch_id)
        .join(models.Student, models.Student.id == models.TestResult.student_id)
        .where(
            models.TestResult.test_id == test_id,
            models.TestResult.student_id == student_id,
        )
    )
    row = (await db.execute(stmt)).first()
    if not row:
        raise HTTPException(status_code=404, detail="Test result not found for this student.")

    result, test, batch_name, student_name = row
    missed_ids = result.missed_question_ids or []
    if not missed_ids:
        raise HTTPException(
            status_code=400,
            detail="No missed questions recorded for this student yet.",
        )

    # 2. Fetch only the missed TestQuestion rows (ordered as on the paper)
    missed_uuids = [UUID(str(qid)) for qid in missed_ids]
    q_stmt = (
        select(models.TestQuestion)
        .where(
            models.TestQuestion.test_id == test_id,
            models.TestQuestion.id.in_(missed_uuids),
        )
        .order_by(models.TestQuestion.section.asc(), models.TestQuestion.question_order.asc())
    )
    questions = (await db.execute(q_stmt)).scalars().all()

    cache_hits = 0
    newly_generated = 0
    cards = []

    # 3. Cache-first loop: only call LLM for questions with remedial_card == None
    for q in questions:
        if q.remedial_card is not None:
            cache_hits += 1
            card_data = q.remedial_card
        else:
            newly_generated += 1
            chunks = []
            if q.source_material_id:
                query_text = f"{q.topic_tag or ''} {q.question_text[:120]}".strip()
                raw_chunks = await query_chunks_fn(
                    query_text=query_text,
                    material_id=str(q.source_material_id),
                    top_k=2,
                )
                chunks = [
                    c.get("text") or c.get("content") or str(c)
                    if isinstance(c, dict)
                    else str(c)
                    for c in raw_chunks
                ]

            q_dict = {
                "question_text": q.question_text,
                "question_type": q.question_type,
                "options": q.options,
                "correct_answer": q.correct_answer,
                "explanation": q.explanation,
                "marking_scheme": q.marking_scheme,
                "topic_tag": q.topic_tag,
            }
            card_data = await asyncio.to_thread(
                test_ai_service.generate_remedial_card_for_question,
                q_dict,
                chunks,
            )
            q.remedial_card = card_data  # Cache in DB for all future students

        cards.append(
            {
                "question_id": q.id,
                "section": q.section,
                "question_order": q.question_order,
                "question_text": q.question_text,
                "topic_tag": q.topic_tag,
                "card": card_data,
            }
        )

    if newly_generated > 0:
        await db.commit()

    return {
        "test_id": test.id,
        "test_title": test.title,
        "test_date": test.test_date,
        "batch_name": batch_name,
        "student_id": student_id,
        "student_name": student_name,
        "marks_obtained": float(result.marks_obtained) if result.marks_obtained is not None else None,
        "total_marks": float(test.total_marks or 0),
        "remarks": result.remarks,
        "cards": cards,
        "cache_hits": cache_hits,
        "newly_generated": newly_generated,
    }
