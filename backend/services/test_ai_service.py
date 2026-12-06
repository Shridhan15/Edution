import asyncio
import json
from typing import List, Optional
from pydantic import BaseModel, Field
import os
import schemas
REVISION_MODEL = os.getenv("GROQ_REVISION_MODEL", "openai/gpt-oss-120b")

from services.llm_service import call_llm

# Token budget guards (~4 chars ≈ 1 token)
MAX_CONTEXT_CHARS_FULL_PAPER = 16000   # ~4,000 tokens
MAX_CONTEXT_CHARS_SINGLE_REV = 2000


# ---------------------------------------------------------------------------
# 1. Strict Pydantic Schemas for Groq Structured Outputs
# ---------------------------------------------------------------------------

class AIMarkingStep(BaseModel):
    point: str = Field(..., description="Grading criterion / expected step")
    marks: float = Field(..., description="Marks awarded for this step")


class AIGeneratedQuestion(BaseModel):
    section: str = Field(..., description="Section label, e.g., 'Section A'")
    question_order: int = Field(..., description="1-based order within the section")
    question_type: str = Field(
        ..., description="One of: MCQ, SHORT_ANSWER, LONG_ANSWER, FILL_IN_BLANK, TRUE_FALSE"
    )
    question_text: str = Field(..., description="The exam question")
    options: Optional[List[str]] = Field(
        None, description="Exactly 4 options for MCQ, otherwise null"
    )
    correct_answer: str = Field(..., description="Correct option or concise model answer")
    explanation: Optional[str] = Field(
        None, description="1-line rationale (especially for MCQ / True-False)"
    )
    marking_scheme: Optional[List[AIMarkingStep]] = Field(
        None, description="Step-wise rubric for SHORT_ANSWER and LONG_ANSWER; null for objective"
    )
    marks: float = Field(..., description="Total marks for this question")
    topic_tag: str = Field(..., description="Specific chapter/topic from the provided context")
    source_material_id: Optional[str] = Field(
        None, description="The material_id UUID from the context tag"
    )


class AIGeneratedPaper(BaseModel):
    questions: List[AIGeneratedQuestion]




class AIRevisedQuestion(BaseModel):
    """Only the editable fields — backend already owns section, order, type, and material_id."""
    question_text: str = Field(..., description="The revised exam question")
    options: Optional[List[str]] = Field(
        None, description="4 options for MCQ, otherwise null"
    )
    correct_answer: str = Field(..., description="Correct option or concise model answer")
    explanation: Optional[str] = Field(
        None, description="1-line rationale for MCQ/True-False, else null"
    )
    marking_scheme: Optional[List[AIMarkingStep]] = Field(
        None, description="Step-wise rubric summing to marks for subjective, else null"
    )
    marks: float = Field(..., description="Total marks for this question")
    topic_tag: str = Field(..., description="Concise topic name")


QUESTION_REVISER_SYSTEM_PROMPT = """You revise a single exam question based on teacher instructions using ONLY <context>.
Rules:
- Keep the same question type and marks unless explicitly told to change them.
- MCQs: 4 distinct options, 1-line explanation, marking_scheme=null.
- Subjective: concise model answer + step-wise marking_scheme summing exactly to marks, options=null.
- Do not repeat any question in <avoid>."""




# ---------------------------------------------------------------------------
# 2. Helpers: Strict Schema & Token-Budgeted Context Builder
# ---------------------------------------------------------------------------

def _strict_schema(name: str, model_cls: type[BaseModel]) -> dict:
    schema = model_cls.model_json_schema()

    def _enforce_strict(node):
        if isinstance(node, dict):
            if node.get("type") == "object" and "properties" in node:
                node["additionalProperties"] = False
                node["required"] = list(node["properties"].keys())
            for v in node.values():
                _enforce_strict(v)
        elif isinstance(node, list):
            for item in node:
                _enforce_strict(item)

    _enforce_strict(schema)
    return {"name": name, "strict": True, "schema": schema}


def build_context_from_chunks(chunks: List[dict], max_chars: int) -> str:
    """Deduplicates Pinecone chunks and caps context size to control input tokens."""
    seen_ids = set()
    blocks = []
    total_chars = 0

    for chunk in chunks:
        cid = chunk.get("id")
        if cid and cid in seen_ids:
            continue
        if cid:
            seen_ids.add(cid)

        header = (
            f"[material_id={chunk.get('material_id', '')} | "
            f"source={chunk.get('title', 'Material')} | "
            f"topic={chunk.get('topic', 'General')}]"
        )
        block = f"{header}\n{chunk.get('text', '').strip()}\n"

        if total_chars + len(block) > max_chars:
            break

        blocks.append(block)
        total_chars += len(block)

    return "\n---\n".join(blocks)


# ---------------------------------------------------------------------------
# 3. System Prompt & Generation Calls
# ---------------------------------------------------------------------------

EXAM_SETTER_SYSTEM_PROMPT = """You are an experienced school and coaching-center exam setter.
Create an offline, printable question paper and teacher's answer key strictly grounded in <study_context>.

Rules:
1. Grounding: Use ONLY facts, formulas, and concepts present in <study_context>. Do not introduce out-of-syllabus content.
2. Exact Counts: Match the exact section names, question types, question counts, and marks specified in <blueprint>.
3. Zero Overlap: Never test the same fact or problem in both an objective question (MCQ/True-False) and a subjective question.
4. MCQs: Provide exactly 4 distinct options with plausible distractors. Avoid "All of the above". Include a 1-line explanation.
5. Subjective (SHORT_ANSWER / LONG_ANSWER): Provide a clear model answer AND a step-wise marking_scheme whose step marks sum EXACTLY to the question's total marks.
6. Attribution: Copy the exact `material_id` UUID from the chunk header into `source_material_id` and set a concise `topic_tag`.
"""


async def generate_test_questions(
    *,
    batch_id: str,
    class_name: str,
    difficulty: str,
    sections: List[dict],
    chunks: List[dict],
    additional_notes: Optional[str] = None,
) -> AIGeneratedPaper:
    context_text = build_context_from_chunks(chunks, MAX_CONTEXT_CHARS_FULL_PAPER)

    section_lines = [
        f"- {s['section']}: {s['count']} × {s['question_type']} ({s['marks_per_question']} marks each)"
        for s in sections
    ]

    user_prompt = f"""<blueprint>
Class Level: {class_name}
Overall Difficulty: {difficulty}
Sections:
{chr(10).join(section_lines)}
</blueprint>

<teacher_instructions>
{additional_notes or "None"}
</teacher_instructions>

<study_context>
{context_text}
</study_context>"""

    raw_json = await asyncio.to_thread(
        call_llm,
        source=f"test_ai_service.generate_test_paper (batch_id={batch_id})",
        system_prompt=EXAM_SETTER_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        temperature=0.3,
        response_schema=_strict_schema("generated_test_paper", AIGeneratedPaper),
    )
    return AIGeneratedPaper.model_validate_json(raw_json)


async def revise_single_question(
    *,
    test_id: str,
    question_id: str,
    question_type: str,
    current_question: dict,
    teacher_instruction: str,
    same_topic_stems: List[str],
    chunks: List[dict],
) -> AIRevisedQuestion:
    # Plain text chunks (no material_id/source header overhead needed for revision)
    context_parts, total_chars = [], 0
    for c in chunks:
        txt = c.get("text", "").strip()
        if not txt or total_chars + len(txt) > MAX_CONTEXT_CHARS_SINGLE_REV:
            break
        context_parts.append(txt)
        total_chars += len(txt)
    context_text = "\n---\n".join(context_parts)

    # Strip null/empty keys & pretty-print whitespace
    compact_q = json.dumps(
        {k: v for k, v in current_question.items() if v is not None},
        separators=(",", ":"),
    )
    avoid_block = "\n".join(f"- {s}" for s in same_topic_stems[:8])

    user_prompt = (
        f"Type: {question_type}\n"
        f"<current>{compact_q}</current>\n"
        f"<instruction>{teacher_instruction}</instruction>\n"
        + (f"<avoid>\n{avoid_block}\n</avoid>\n" if avoid_block else "")
        + f"<context>\n{context_text}\n</context>"
    )

    raw_json = await asyncio.to_thread(
        call_llm,
        source=f"test_ai_service.revise_question (test_id={test_id}, question_id={question_id})",
        model=REVISION_MODEL,
        system_prompt=QUESTION_REVISER_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        temperature=0.35,
        response_schema=_strict_schema("revised_test_question", AIRevisedQuestion),
    )
    return AIRevisedQuestion.model_validate_json(raw_json)




REMEDIAL_CARD_SYSTEM_PROMPT = (
    "You are a supportive tutor creating a concise remedial study card for a "
    "student who missed an exam question. Ground your explanation strictly in "
    "the provided study material. Keep language simple, clear, and actionable."
)


def generate_remedial_card_for_question(
    question_dict: dict,
    context_chunks: list[str],
) -> dict:
    context_text = "\n\n".join(context_chunks)[:2000] if context_chunks else "No extra material."
    compact_q = json.dumps(
        {k: v for k, v in question_dict.items() if v is not None},
        separators=(",", ":"),
    )

    user_prompt = (
        f"<study_material>\n{context_text}\n</study_material>\n\n"
        f"<missed_question>\n{compact_q}\n</missed_question>\n\n"
        "Generate a RemedialCard helping a student master this exact concept."
    )

    raw = call_llm(
        source="generate_remedial_card",
        system_prompt=REMEDIAL_CARD_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        model=REVISION_MODEL,  # e.g. openai/gpt-oss-20b
        temperature=0.3,
        response_schema={
            "name": "remedial_card",
            "strict": True,
            "schema": schemas.RemedialCard.model_json_schema(),
        },
    )

    return schemas.RemedialCard.model_validate_json(raw).model_dump()