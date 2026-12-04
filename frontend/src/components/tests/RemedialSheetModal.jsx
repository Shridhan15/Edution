import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useStudentRemedialSheet } from "../../hooks/useTests";
import RemedialCardItem from "./RemedialCardItem";

export default function RemedialSheetModal({ testId, studentId, onClose }) {
  const { mutate, data, isPending, error, reset } = useStudentRemedialSheet();

  useEffect(() => {
    if (testId && studentId) {
      mutate({ testId, studentId });
    }
    return () => reset();
  }, [testId, studentId, mutate, reset]);

  if (!testId || !studentId) return null;

  const pct =
    data && data.marks_obtained !== null && data.total_marks > 0
      ? Math.round((data.marks_obtained / data.total_marks) * 100)
      : null;

  return (
    <>
      {/* Screen Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 print:hidden">
        <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
            <div>
              <h3 className="text-base font-semibold text-gray-900">
                Remedial Study Notes
              </h3>
              {data && (
                <p className="mt-0.5 text-xs text-gray-500">
                  {data.student_name} • {data.test_title} ({data.cards.length}{" "}
                  concept
                  {data.cards.length === 1 ? "" : "s"} • {data.cache_hits}{" "}
                  cached, {data.newly_generated} new)
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {data && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  Print Sheet
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-6 py-5">
            {isPending ? (
              <div className="py-14 text-center">
                <p className="text-sm font-medium text-gray-700">
                  Preparing personalized remedial notes...
                </p>
                <p className="mt-1 text-xs text-gray-400">
                  Reusing cached concept cards and generating any missing ones.
                </p>
              </div>
            ) : error ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700">
                {error.message || "Failed to load remedial notes."}
              </div>
            ) : data ? (
              <div className="space-y-4">
                {data.remarks && (
                  <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-xs text-indigo-950">
                    <span className="font-semibold">Teacher&apos;s Note:</span>{" "}
                    {data.remarks}
                  </div>
                )}

                {data.cards.map((item, idx) => (
                  <RemedialCardItem
                    key={item.question_id}
                    item={item}
                    index={idx}
                  />
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Isolated Print Portal */}
      {data &&
        createPortal(
          <div className="hidden print:block print:p-6">
            <div className="mb-5 border-b-2 border-gray-800 pb-3">
              <h1 className="text-lg font-bold text-gray-900">
                Remedial Study Sheet — {data.test_title}
              </h1>
              <div className="mt-1 flex flex-wrap justify-between text-xs text-gray-600">
                <span>
                  Student: <strong>{data.student_name}</strong> (
                  {data.batch_name})
                </span>
                <span>
                  Score:{" "}
                  <strong>
                    {data.marks_obtained}/{data.total_marks}
                    {pct !== null ? ` (${pct}%)` : ""}
                  </strong>
                  {data.test_date ? ` • ${data.test_date}` : ""}
                </span>
              </div>
              {data.remarks && (
                <p className="mt-2 text-xs italic text-gray-700">
                  Teacher&apos;s Note: {data.remarks}
                </p>
              )}
            </div>

            <div className="space-y-4">
              {data.cards.map((item, idx) => (
                <RemedialCardItem
                  key={item.question_id}
                  item={item}
                  index={idx}
                />
              ))}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
