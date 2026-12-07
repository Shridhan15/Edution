# Remedial Study Notes Feature

A personalized, AI-generated remedial study notes system for offline tests. Instead of scheduling traditional retests for students who struggle on an exam, tutors can tag the exact questions a student missed during grading and generate a print-ready, concept-focused remedial study sheet.

---

## Key Architecture Highlights

* **Question-Level Caching:** Remedial cards are generated **once per question** and cached in Postgres (`test_questions.remedial_card` as `JSONB`). If multiple students miss the same question, the LLM is only called for the first student; all subsequent students reuse the cached card with zero extra latency or token cost.
* **On-Demand (Lazy) Generation:** Saving marks only persists `missed_question_ids`. Remedial cards are generated lazily when a tutor clicks **View Remedial** or **Remedial Notes**, and only for the specific questions that student missed.
* **Grounded in Study Material:** Each cache miss queries relevant chunks from the question's source study material (`query_material_chunks`) before generating the card.
* **Strict Structured Output:** Uses the centralized `call_llm` service with Pydantic `ConfigDict(extra="forbid")` JSON schemas so every generated card is guaranteed to match the expected structure and is logged to `backend/logs/llm_calls.log`.
* **Isolated Print Layout:** Uses a React Portal (`createPortal`) with Tailwind `print:` utilities so clicking **Print Sheet** prints only the clean student handout without modals or background UI.

---

## Database Schema Changes

Two columns were added to support per-student missed-question tracking and question-level caching:

```sql
-- Store cached AI-generated remedial card per question
ALTER TABLE test_questions
ADD COLUMN IF NOT EXISTS remedial_card JSONB;

-- Store list of missed question UUIDs per student result
ALTER TABLE test_results
ADD COLUMN IF NOT EXISTS missed_question_ids JSONB;
```

---

## Backend Overview

### 1. Schemas (`backend/schemas.py`)

* **`RemedialQuickCheck`** & **`RemedialCard`**: Strict Pydantic models (`model_config = ConfigDict(extra="forbid")`) defining:
  * `concept`
  * `simple_explanation`
  * `key_points`
  * `common_mistake`
  * `worked_example`
  * `quick_check` (`question`, `answer`)
* **`StudentMarkEntry`**: Extended with `missed_question_ids: Optional[List[UUID]] = None`.
* **`StudentRemedialSheetResponse`**: Response model containing student/test metadata, assembled `cards`, `cache_hits`, and `newly_generated` counts.

### 2. AI Service (`backend/services/test_ai_service.py`)

* **`generate_remedial_card_for_question(question_dict, context_chunks)`**: Calls `call_llm` with `source="generate_remedial_card"`, `REVISION_MODEL`, and the strict `RemedialCard` JSON schema.

### 3. Test Service (`backend/services/test_service.py`)

* **`update_bulk_marks`**: Persists deduplicated `missed_question_ids` for `GRADED` students (and clears them if a student is switched to `ABSENT` or `PENDING`).
* **`get_test_results`** & **`get_student_test_results`**: Return `missed_question_ids` for each student result.
* **`get_or_generate_student_remedial_sheet`**:
  1. Fetches the student's `missed_question_ids` and queries only those `TestQuestion` rows.
  2. Loops through each missed question:
     * **Cache Hit:** Uses `q.remedial_card` directly.
     * **Cache Miss:** Fetches `top_k=2` chunks via `query_material_chunks`, runs `generate_remedial_card_for_question` via `asyncio.to_thread`, and saves the result to `q.remedial_card`.
  3. Commits newly generated cards and returns the assembled sheet.

### 4. API Endpoint (`backend/routes/tests.py`)

* **`POST /api/tests/{test_id}/results/{student_id}/remedial`**
  * Returns `StudentRemedialSheetResponse`.
  * Returns `400 Bad Request` if no missed questions have been saved for that student yet.

---

## Frontend Overview

| File | Responsibility |
| :--- | :--- |
| `frontend/src/api/tests.js` | `generateStudentRemedialSheet(testId, studentId)` API client. |
| `frontend/src/hooks/useTests.js` | `useStudentRemedialSheet()` React Query mutation hook. |
| `frontend/src/components/tests/MissedQuestionsSelector.jsx` | Compact `Q1`, `Q2`, `Q3`... pill selector rendered under each graded student row. |
| `frontend/src/components/tests/RemedialCardItem.jsx` | Renders a single concept card (explanation, key takeaways, common mistake, worked example, quick check). |
| `frontend/src/components/tests/RemedialSheetModal.jsx` | Fetches and displays the student's remedial sheet, shows cache hit/miss stats, and provides a `createPortal` print view. |
| `frontend/src/components/tests/TestMarksModal.jsx` | Integrates `MissedQuestionsSelector` and the **View Remedial** button into the bulk grading workflow. |
| `frontend/src/components/tests/StudentTestsSection.jsx` | Displays the **Remedial Notes** button on a student's profile test history. |

---

## Usage & Verification Workflow

1. **Tag Missed Questions:** Open **Enter Marks** on a published test, enter marks for a student, toggle the missed question pills (e.g., `Q1`, `Q2`), and click **Save Marks**.
2. **Generate Remedial Sheet (Cache Miss):** Reopen **Edit Marks** and click **View Remedial** for that student. The header will show `0 cached, 2 new` and log 2 calls in `backend/logs/llm_calls.log`.
3. **Verify Cache Hit:** Open **View Remedial** for another student who missed the same questions. The sheet loads immediately with `2 cached, 0 new` and **0 new LLM calls**.
4. **Print Handout:** Click **Print Sheet** inside the modal to export or print a clean, distraction-free study sheet.
