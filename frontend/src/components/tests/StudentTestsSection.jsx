import { useMemo, useState } from "react";
import { useStudentTestResults } from "../../hooks/useTests";
import RemedialSheetModal from "./RemedialSheetModal";

const STATUS_BADGES = {
  GRADED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  ABSENT: "bg-amber-50 text-amber-700 border-amber-200",
  PENDING: "bg-blue-50 text-blue-700 border-blue-200",
};

const STATUS_LABELS = {
  GRADED: "Graded",
  ABSENT: "Absent",
  PENDING: "Awaiting Result",
};

export default function StudentTestsSection({ studentId, embedded = false }) {
  const {
    data: results = [],
    isLoading,
    error,
  } = useStudentTestResults(studentId);

  const [remedialTestId, setRemedialTestId] = useState(null);

  const summary = useMemo(() => {
    const graded = results.filter(
      (r) => r.status === "GRADED" && r.percentage !== null,
    );
    const absent = results.filter((r) => r.status === "ABSENT").length;
    const avgPct =
      graded.length > 0
        ? (
            graded.reduce((acc, r) => acc + r.percentage, 0) / graded.length
          ).toFixed(1)
        : null;

    return {
      total: results.length,
      gradedCount: graded.length,
      absent,
      avgPct,
    };
  }, [results]);

  return (
    <>
      <div
        className={
          embedded
            ? ""
            : "rounded-xl border border-gray-100 bg-white p-6 shadow-sm"
        }
      >
        {/* Full Header (standalone mode only) */}
        {!embedded && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">
                Test Performance ({summary.total})
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">
                Published tests and recorded scores across all enrolled batches.
              </p>
            </div>

            {summary.total > 0 && (
              <div className="flex items-center gap-4 text-xs">
                <span className="text-gray-500">
                  Graded:{" "}
                  <strong className="text-gray-900">
                    {summary.gradedCount}
                  </strong>
                </span>
                <span className="text-gray-500">
                  Absent:{" "}
                  <strong className="text-amber-700">{summary.absent}</strong>
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-900">
                  Avg: {summary.avgPct !== null ? `${summary.avgPct}%` : "—"}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Compact Summary Strip (embedded mode — matches Attendance tab) */}
        {embedded && summary.total > 0 && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-lg bg-gray-50 px-4 py-2.5 text-xs font-medium">
            <div className="flex flex-wrap gap-4">
              <span className="text-gray-600">
                Total Tests: {summary.total}
              </span>
              <span className="text-emerald-600">
                Graded: {summary.gradedCount}
              </span>
              <span className="text-amber-600">Absent: {summary.absent}</span>
            </div>
            <span className="font-semibold text-slate-900">
              Avg: {summary.avgPct !== null ? `${summary.avgPct}%` : "—"}
            </span>
          </div>
        )}

        {isLoading ? (
          <p className="py-6 text-sm text-gray-400">Loading test history...</p>
        ) : error ? (
          <p className="py-6 text-sm text-red-500">Error: {error.message}</p>
        ) : results.length === 0 ? (
          <div className="rounded-lg border-2 border-dashed border-gray-100 py-8 text-center text-sm text-gray-500">
            No published tests recorded for this student yet.
          </div>
        ) : (
          <div className="divide-y divide-gray-100 rounded-xl border border-gray-200">
            {results.map((item) => (
              <div
                key={item.result_id}
                className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <p className="truncate text-sm font-semibold text-gray-900">
                      {item.test_title}
                    </p>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                        STATUS_BADGES[item.status] || STATUS_BADGES.PENDING
                      }`}
                    >
                      {STATUS_LABELS[item.status] || item.status}
                    </span>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                    <span>{item.batch_name}</span>
                    {item.test_date && (
                      <>
                        <span>•</span>
                        <span>{item.test_date}</span>
                      </>
                    )}
                    {item.remarks && (
                      <>
                        <span>•</span>
                        <span className="italic text-gray-600">
                          &ldquo;{item.remarks}&rdquo;
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-end">
                  {item.status === "GRADED" && item.marks_obtained !== null ? (
                    <>
                      <p className="text-sm font-bold text-gray-900">
                        {item.marks_obtained} / {item.total_marks}
                      </p>
                      {item.percentage !== null && (
                        <p className="text-xs font-medium text-emerald-700">
                          {item.percentage}%
                        </p>
                      )}
                      {item.missed_question_ids?.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setRemedialTestId(item.test_id)}
                          className="mt-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100"
                        >
                          Remedial Notes ({item.missed_question_ids.length})
                        </button>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-gray-400">
                      Max {item.total_marks} marks
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Remedial Notes Modal */}
      <RemedialSheetModal
        testId={remedialTestId}
        studentId={studentId}
        onClose={() => setRemedialTestId(null)}
      />
    </>
  );
}
