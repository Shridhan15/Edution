import { useMemo, useState } from "react";
import { useTestDetail, usePublishTest } from "../../hooks/useTests";
import QuestionCard from "./QuestionCard";
import { createPortal } from "react-dom";

export default function TestPaperModal({
  testId,
  batchId,
  batchName,
  onClose,
}) {
  const [showAnswerKey, setShowAnswerKey] = useState(false);

  const { data: test, isLoading, error } = useTestDetail(testId);
  const { mutate: publishTest, isPending: isPublishing } =
    usePublishTest(batchId);

  const groupedSections = useMemo(() => {
    if (!test?.questions) return [];
    const map = {};
    for (const q of test.questions) {
      if (!map[q.section]) map[q.section] = [];
      map[q.section].push(q);
    }
    return Object.entries(map).map(([section, items]) => [
      section,
      [...items].sort((a, b) => a.question_order - b.question_order),
    ]);
  }, [test]);

  if (!testId) return null;

  const isDraft = test?.status === "DRAFT";

  const handlePrint = (withAnswers) => {
    setShowAnswerKey(withAnswers);
    // Allow React to toggle answer key visibility before opening print dialog
    setTimeout(() => window.print(), 100);
  };

  const handlePublish = () => {
    if (
      window.confirm(
        "Publish this test? It will snapshot the current batch roster and appear as 'Awaiting Result' on student profiles.",
      )
    ) {
      publishTest(test.id);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 print:static print:bg-white print:p-0">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-xl print:max-h-none print:max-w-none print:shadow-none">
        {/* Top Controls Bar (hidden on print) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-6 py-4 print:hidden">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold text-gray-900">
              {isDraft ? "Review Draft Paper" : "Question Paper"}
            </h3>
            {test && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                {test.status}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAnswerKey((v) => !v)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                showAnswerKey
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-gray-200 text-gray-700 hover:bg-gray-50"
              }`}
            >
              {showAnswerKey ? "Hide Answer Key" : "Show Answer Key"}
            </button>

            <button
              type="button"
              onClick={() => handlePrint(false)}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              Print Paper
            </button>

            <button
              type="button"
              onClick={() => handlePrint(true)}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              Print Answer Key
            </button>

            {isDraft && (
              <button
                type="button"
                disabled={isPublishing}
                onClick={handlePublish}
                className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {isPublishing ? "Publishing..." : "Publish Test"}
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="ml-1 text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Paper Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 print:overflow-visible print:p-4">
          {isLoading ? (
            <p className="py-10 text-center text-sm text-gray-400">
              Loading paper...
            </p>
          ) : error ? (
            <p className="py-10 text-center text-sm text-red-500">
              {error.message}
            </p>
          ) : (
            <div className="space-y-6">
              {/* Printable Exam Header */}
              <div className="border-b-2 border-gray-900 pb-4 text-center">
                <h1 className="text-xl font-bold text-gray-900">
                  {test.title}
                </h1>
                {batchName && (
                  <p className="mt-0.5 text-xs font-semibold text-gray-600">
                    Batch: {batchName}
                  </p>
                )}
                {showAnswerKey && (
                  <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    Teacher&apos;s Answer Key &amp; Marking Scheme
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs font-medium text-gray-600">
                  {test.test_date && <span>Date: {test.test_date}</span>}
                  <span>Time Allowed: {test.duration_minutes} mins</span>
                  <span>Max Marks: {test.total_marks}</span>
                </div>
                {test.instructions && (
                  <p className="mt-2 text-xs italic text-gray-500">
                    General Instructions: {test.instructions}
                  </p>
                )}
              </div>

              {/* Sections */}
              {groupedSections.map(([sectionName, questions]) => (
                <div key={sectionName} className="space-y-3">
                  <h2 className="border-b border-gray-200 pb-1 text-sm font-bold uppercase tracking-wide text-gray-800">
                    {sectionName}
                  </h2>

                  <div className="space-y-3">
                    {questions.map((q) => (
                      <QuestionCard
                        key={q.id}
                        question={q}
                        testId={test.id}
                        batchId={batchId}
                        isDraft={isDraft}
                        showAnswerKey={showAnswerKey}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
