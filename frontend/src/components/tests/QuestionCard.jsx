import { useState } from "react";
import {
  useUpdateQuestion,
  useReviseQuestion,
  useDeleteQuestion,
} from "../../hooks/useTests";

const OPTION_LETTERS = ["a", "b", "c", "d"];

export default function QuestionCard({
  question,
  testId,
  batchId,
  isDraft,
  showAnswerKey,
}) {
  const [mode, setMode] = useState("view"); // "view" | "edit" | "revise"
  const [aiInstruction, setAiInstruction] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Local edit state
  const [editText, setEditText] = useState(question.question_text);
  const [editMarks, setEditMarks] = useState(question.marks);
  const [editAnswer, setEditAnswer] = useState(question.correct_answer);
  const [editOptions, setEditOptions] = useState(question.options || []);

  const { mutate: updateQuestion, isPending: isSaving } = useUpdateQuestion(
    testId,
    batchId,
  );
  const { mutate: reviseQuestion, isPending: isRevising } = useReviseQuestion(
    testId,
    batchId,
  );
  const { mutate: deleteQuestion, isPending: isDeleting } = useDeleteQuestion(
    testId,
    batchId,
  );

  const openEdit = () => {
    setEditText(question.question_text);
    setEditMarks(question.marks);
    setEditAnswer(question.correct_answer);
    setEditOptions(question.options || []);
    setErrorMsg("");
    setMode("edit");
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    updateQuestion(
      {
        questionId: question.id,
        payload: {
          question_text: editText.trim(),
          marks: Number(editMarks),
          correct_answer: editAnswer.trim(),
          options: question.question_type === "MCQ" ? editOptions : undefined,
        },
      },
      {
        onSuccess: () => setMode("view"),
        onError: (err) =>
          setErrorMsg(err.message || "Failed to update question."),
      },
    );
  };

  const handleRevise = (e) => {
    e.preventDefault();
    if (!aiInstruction.trim()) return;
    setErrorMsg("");
    reviseQuestion(
      { questionId: question.id, instruction: aiInstruction.trim() },
      {
        onSuccess: () => {
          setAiInstruction("");
          setMode("view");
        },
        onError: (err) => setErrorMsg(err.message || "AI revision failed."),
      },
    );
  };

  const handleDelete = () => {
    if (window.confirm("Remove this question from the paper?")) {
      deleteQuestion(question.id);
    }
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 print:break-inside-avoid print:border-0 print:p-0 print:py-2">
      {/* Top Row: Q# + Text + Marks */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-900">
              Q{question.question_order}.
            </span>
            {question.topic_tag && (
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600 print:hidden">
                {question.topic_tag}
              </span>
            )}
          </div>

          {mode !== "edit" && (
            <p className="mt-1.5 whitespace-pre-wrap text-sm text-gray-900">
              {question.question_text}
            </p>
          )}
        </div>

        <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 print:bg-transparent print:p-0">
          [{question.marks} {Number(question.marks) === 1 ? "mark" : "marks"}]
        </span>
      </div>

      {/* MCQ Options (View Mode) */}
      {mode !== "edit" && question.options?.length > 0 && (
        <div className="mt-2.5 grid grid-cols-1 gap-1.5 pl-4 sm:grid-cols-2">
          {question.options.map((opt, idx) => (
            <p key={idx} className="text-sm text-gray-700">
              <span className="font-medium text-gray-900">
                ({OPTION_LETTERS[idx] || idx + 1})
              </span>{" "}
              {opt}
            </p>
          ))}
        </div>
      )}

      {/* Answer Key & Step-wise Marking Scheme */}
      {mode !== "edit" && showAnswerKey && (
        <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs print:border-gray-300 print:bg-white">
          <p className="font-semibold text-emerald-900">
            Answer:{" "}
            <span className="font-normal text-gray-800">
              {question.correct_answer}
            </span>
          </p>

          {question.explanation && (
            <p className="mt-1 text-gray-600">
              <span className="font-medium text-gray-800">Explanation:</span>{" "}
              {question.explanation}
            </p>
          )}

          {question.marking_scheme?.length > 0 && (
            <div className="mt-2 border-t border-emerald-200/70 pt-2">
              <p className="mb-1 font-semibold text-emerald-900">
                Marking Scheme:
              </p>
              <ul className="space-y-0.5 pl-4 list-disc text-gray-700">
                {question.marking_scheme.map((step, i) => (
                  <li key={i}>
                    {step.point}{" "}
                    <span className="font-semibold text-emerald-800">
                      ({step.marks}{" "}
                      {Number(step.marks) === 1 ? "mark" : "marks"})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Inline Manual Edit Form */}
      {mode === "edit" && (
        <form onSubmit={handleSaveEdit} className="mt-3 space-y-3 print:hidden">
          {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Question
            </label>
            <textarea
              rows={2}
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
            />
          </div>

          {question.question_type === "MCQ" && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {editOptions.map((opt, idx) => (
                <input
                  key={idx}
                  type="text"
                  value={opt}
                  onChange={(e) =>
                    setEditOptions((prev) =>
                      prev.map((o, i) => (i === idx ? e.target.value : o)),
                    )
                  }
                  placeholder={`Option ${OPTION_LETTERS[idx]}`}
                  className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs"
                />
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-gray-600">
                Correct Answer / Model Answer
              </label>
              <input
                type="text"
                value={editAnswer}
                onChange={(e) => setEditAnswer(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">
                Marks
              </label>
              <input
                type="number"
                step={0.5}
                min={0.5}
                value={editMarks}
                onChange={(e) => setEditMarks(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setMode("view")}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {isSaving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      )}

      {/* AI Single-Question Revision Form */}
      {mode === "revise" && (
        <form
          onSubmit={handleRevise}
          className="mt-3 space-y-2 rounded-lg bg-indigo-50/70 p-3 print:hidden"
        >
          {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}
          <label className="block text-xs font-medium text-indigo-900">
            How should AI revise this question?
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={aiInstruction}
              onChange={(e) => setAiInstruction(e.target.value)}
              placeholder="e.g., Make this a numerical problem, or simplify the wording..."
              className="flex-1 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs focus:border-indigo-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isRevising || !aiInstruction.trim()}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {isRevising ? "Revising..." : "Apply"}
            </button>
            <button
              type="button"
              disabled={isRevising}
              onClick={() => setMode("view")}
              className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Draft Action Bar */}
      {isDraft && mode === "view" && (
        <div className="mt-3 flex items-center justify-end gap-2 border-t border-gray-100 pt-2.5 print:hidden">
          <button
            type="button"
            onClick={() => {
              setErrorMsg("");
              setMode("revise");
            }}
            className="rounded-md bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100"
          >
            Ask AI to Revise
          </button>
          <button
            type="button"
            onClick={openEdit}
            className="rounded-md bg-gray-100 px-2.5 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-200"
          >
            Edit
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={handleDelete}
            className="rounded-md px-2.5 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50"
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
