import { useState } from "react";
import { useBatchTests, useDeleteTest } from "../../hooks/useTests";
import ScheduleTestModal from "./ScheduleTestModal";
// Step 3 & 4 modals will plug in here:
import TestPaperModal from "./TestPaperModal";
import TestMarksModal from "./TestMarksModal";

const STATUS_STYLES = {
  DRAFT: "bg-amber-50 text-amber-700 border-amber-200",
  PUBLISHED: "bg-blue-50 text-blue-700 border-blue-200",
  GRADED: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const STATUS_LABELS = {
  DRAFT: "Draft",
  PUBLISHED: "Awaiting Grading",
  GRADED: "Graded",
};

export default function BatchTestsSection({ batch }) {
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [activePaperTestId, setActivePaperTestId] = useState(null);
  const [activeMarksTest, setActiveMarksTest] = useState(null);

  const { data: tests = [], isLoading } = useBatchTests(batch.id);
  const { mutate: deleteTest, isPending: isDeleting } = useDeleteTest(batch.id);

  const handleDelete = (test) => {
    if (window.confirm(`Delete "${test.title}"? This cannot be undone.`)) {
      deleteTest(test.id);
    }
  };

  return (
    <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">
            Tests &amp; Grading ({tests.length})
          </h2>
          <p className="mt-0.5 text-xs text-gray-500">
            Generate offline question papers from assigned chapters, print, and
            record marks.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsScheduleOpen(true)}
          className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors"
        >
          + Schedule Test
        </button>
      </div>
      {isLoading ? (
        <p className="py-6 text-sm text-gray-400">Loading tests...</p>
      ) : tests.length === 0 ? (
        <div className="rounded-lg border-2 border-dashed border-gray-100 py-10 text-center text-sm text-gray-500">
          No tests scheduled for this batch yet. Click &quot;+ Schedule
          Test&quot; to generate one.
        </div>
      ) : (
        <div className="divide-y divide-gray-100 rounded-xl border border-gray-200">
          {tests.map((test) => (
            <div
              key={test.id}
              className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <p className="truncate text-sm font-semibold text-gray-900">
                    {test.title}
                  </p>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                      STATUS_STYLES[test.status] || STATUS_STYLES.DRAFT
                    }`}
                  >
                    {STATUS_LABELS[test.status] || test.status}
                  </span>
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                  {test.test_date && <span>{test.test_date}</span>}
                  {test.test_date && <span>•</span>}
                  <span>{test.duration_minutes} mins</span>
                  <span>•</span>
                  <span>{test.total_marks} marks</span>
                  <span>•</span>
                  <span>{test.question_count} questions</span>
                  {test.status !== "DRAFT" && (
                    <>
                      <span>•</span>
                      <span className="font-medium text-gray-700">
                        {test.graded_count}/{test.total_students} graded
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActivePaperTestId(test.id)}
                  className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 transition-colors"
                >
                  {test.status === "DRAFT" ? "Review Draft" : "View Paper"}
                </button>

                {test.status !== "DRAFT" && (
                  <button
                    type="button"
                    onClick={() => setActiveMarksTest(test)}
                    className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 transition-colors"
                  >
                    {test.status === "GRADED" ? "Edit Marks" : "Enter Marks"}
                  </button>
                )}

                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => handleDelete(test)}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-gray-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <ScheduleTestModal
        isOpen={isScheduleOpen}
        onClose={() => setIsScheduleOpen(false)}
        batch={batch}
        onCreated={(createdTest) => {
          setIsScheduleOpen(false);
          setActivePaperTestId(createdTest.id);
        }}
      />
      <TestPaperModal
        testId={activePaperTestId}
        batchId={batch.id}
        batchName={batch.name}
        onClose={() => setActivePaperTestId(null)}
      />  
      <TestMarksModal
        test={activeMarksTest}
        batchId={batch.id}
        onClose={() => setActiveMarksTest(null)}
      />
    </div>
  );
}
