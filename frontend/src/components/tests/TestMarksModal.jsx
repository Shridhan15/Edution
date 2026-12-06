import { useEffect, useMemo, useState } from "react";
import {
  useTestResults,
  useSaveTestResults,
  useTestDetail,
} from "../../hooks/useTests";
import MissedQuestionsSelector from "./MissedQuestionsSelector";
import RemedialSheetModal from "./RemedialSheetModal";

export default function TestMarksModal({ test, batchId, onClose }) {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const { data: testDetail } = useTestDetail(test?.id);
  const questions = testDetail?.questions || [];
  const [remedialStudentId, setRemedialStudentId] = useState(null);

  const { data: results = [], isLoading, error } = useTestResults(test?.id);
  const { mutate: saveResults, isPending: isSaving } = useSaveTestResults(
    test?.id,
    batchId,
  );

  // Sync server roster into local editable state when loaded
  useEffect(() => {
    if (results.length > 0) {
      setRows(
        results.map((r) => ({
          student_id: r.student_id,
          student_name: r.student_name,
          missed_question_ids: r.missed_question_ids || [],
          marks_input:
            r.marks_obtained !== null && r.marks_obtained !== undefined
              ? String(r.marks_obtained)
              : "",
          status: r.status || "PENDING",
          remarks: r.remarks || "",
        })),
      );
      setErrorMsg("");
    }
  }, [results]);

  const maxMarks = Number(test?.total_marks ?? 0);

  const stats = useMemo(() => {
    let graded = 0;
    let absent = 0;
    let sum = 0;

    for (const r of rows) {
      if (r.status === "ABSENT") {
        absent += 1;
      } else if (r.status === "GRADED" && r.marks_input !== "") {
        const val = Number(r.marks_input);
        if (!Number.isNaN(val)) {
          graded += 1;
          sum += val;
        }
      }
    }

    const avg = graded > 0 ? (sum / graded).toFixed(1) : "—";
    return { graded, absent, total: rows.length, avg };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.student_name.toLowerCase().includes(q));
  }, [rows, search]);

  if (!test) return null;

  const updateRow = (studentId, updater) => {
    setRows((prev) =>
      prev.map((r) => (r.student_id === studentId ? updater(r) : r)),
    );
  };

  const handleMarksChange = (studentId, rawValue) => {
    setErrorMsg("");
    updateRow(studentId, (r) => ({
      ...r,
      marks_input: rawValue,
      status: rawValue.trim() === "" ? "PENDING" : "GRADED",
    }));
  };

  const handleToggleAbsent = (studentId) => {
    setErrorMsg("");
    updateRow(studentId, (r) => {
      const nextAbsent = r.status !== "ABSENT";
      return {
        ...r,
        status: nextAbsent ? "ABSENT" : "PENDING",
        marks_input: nextAbsent ? "" : r.marks_input,
      };
    });
  };

  const handleRemarksChange = (studentId, value) => {
    updateRow(studentId, (r) => ({ ...r, remarks: value }));
  };

  const handleToggleMissed = (studentId, questionId) => {
    updateRow(studentId, (r) => {
      const exists = r.missed_question_ids.includes(questionId);
      return {
        ...r,
        missed_question_ids: exists
          ? r.missed_question_ids.filter((id) => id !== questionId)
          : [...r.missed_question_ids, questionId],
      };
    });
  };

  const handleSave = (e) => {
    e.preventDefault();
    setErrorMsg("");

    // Validate all graded entries before sending
    const payload = [];
    for (const r of rows) {
      if (r.status === "GRADED") {
        const num = Number(r.marks_input);
        if (r.marks_input.trim() === "" || Number.isNaN(num)) {
          return setErrorMsg(`Invalid marks entered for ${r.student_name}.`);
        }
        if (num < 0 || num > maxMarks) {
          return setErrorMsg(
            `Marks for ${r.student_name} must be between 0 and ${maxMarks}.`,
          );
        }
        payload.push({
          student_id: r.student_id,
          marks_obtained: num,
          status: "GRADED",
          remarks: r.remarks.trim() || null,
          missed_question_ids: r.missed_question_ids || [],
        });
      } else {
        payload.push({
          student_id: r.student_id,
          marks_obtained: null,
          status: r.status, // "ABSENT" or "PENDING"
          remarks: r.remarks.trim() || null,
          missed_question_ids: [],
        });
      }
    }

    saveResults(payload, {
      onSuccess: () => onClose(),
      onError: (err) => setErrorMsg(err.message || "Failed to save marks."),
    });
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 print:hidden">
        <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
            <div>
              <h3 className="text-base font-semibold text-gray-900">
                Enter Marks — {test.title}
              </h3>
              <p className="mt-0.5 text-xs text-gray-500">
                {test.test_date ? `${test.test_date} • ` : ""}
                Max Marks:{" "}
                <span className="font-semibold text-gray-800">{maxMarks}</span>
              </p>
            </div>
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
          </div>

          {/* Live Summary & Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-slate-50/70 px-6 py-3">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="text-gray-600">
                Graded:{" "}
                <strong className="text-emerald-700">
                  {stats.graded}/{stats.total}
                </strong>
              </span>
              <span className="text-gray-600">
                Absent:{" "}
                <strong className="text-amber-700">{stats.absent}</strong>
              </span>
              <span className="text-gray-600">
                Class Avg:{" "}
                <strong className="text-slate-900">{stats.avg}</strong>
              </span>
            </div>

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student..."
              className="w-48 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs focus:border-slate-400 focus:outline-none"
            />
          </div>

          {/* Grading Table */}
          <form
            onSubmit={handleSave}
            className="flex-1 overflow-y-auto px-6 py-4"
          >
            {errorMsg && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            {isLoading ? (
              <p className="py-10 text-center text-sm text-gray-400">
                Loading student roster...
              </p>
            ) : error ? (
              <p className="py-10 text-center text-sm text-red-500">
                {error.message}
              </p>
            ) : rows.length === 0 ? (
              <p className="py-10 text-center text-sm text-gray-400">
                No students were enrolled in this batch when the test was
                published.
              </p>
            ) : (
              <div className="divide-y divide-gray-100 rounded-xl border border-gray-200">
                {/* Column Header */}
                <div className="grid grid-cols-12 gap-2 bg-gray-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  <div className="col-span-4">Student</div>
                  <div className="col-span-3">Marks (/{maxMarks})</div>
                  <div className="col-span-2 text-center">Absent</div>
                  <div className="col-span-3">Remarks</div>
                </div>

                {filteredRows.map((row) => {
                  const isAbsent = row.status === "ABSENT";
                  const isGraded = row.status === "GRADED";
                  const missedIds = row.missed_question_ids || [];
                  const numVal = Number(row.marks_input);
                  const isOutOfRange =
                    !isAbsent &&
                    row.marks_input !== "" &&
                    (Number.isNaN(numVal) || numVal < 0 || numVal > maxMarks);

                  return (
                    <div
                      key={row.student_id}
                      className={`px-4 py-2.5 ${isAbsent ? "bg-amber-50/40" : ""}`}
                    >
                      <div className="grid grid-cols-12 items-center gap-2">
                        <div className="col-span-4 truncate text-sm font-medium text-gray-900">
                          {row.student_name}
                        </div>

                        <div className="col-span-3">
                          <input
                            type="number"
                            step={0.5}
                            min={0}
                            max={maxMarks}
                            disabled={isAbsent}
                            value={row.marks_input}
                            onChange={(e) =>
                              handleMarksChange(row.student_id, e.target.value)
                            }
                            placeholder={isAbsent ? "Absent" : "—"}
                            className={`w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none disabled:bg-gray-100 disabled:text-gray-400 ${
                              isOutOfRange
                                ? "border-red-400 bg-red-50 text-red-700"
                                : "border-gray-200 focus:border-slate-400"
                            }`}
                          />
                        </div>

                        <div className="col-span-2 flex justify-center">
                          <button
                            type="button"
                            onClick={() => handleToggleAbsent(row.student_id)}
                            className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                              isAbsent
                                ? "border-amber-300 bg-amber-100 text-amber-800"
                                : "border-gray-200 bg-white text-gray-500 hover:bg-gray-50"
                            }`}
                          >
                            {isAbsent ? "Absent" : "Present"}
                          </button>
                        </div>

                        <div className="col-span-3">
                          <input
                            type="text"
                            value={row.remarks}
                            onChange={(e) =>
                              handleRemarksChange(
                                row.student_id,
                                e.target.value,
                              )
                            }
                            placeholder="Optional note..."
                            className="w-full rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs focus:border-slate-400 focus:outline-none"
                          />
                        </div>
                      </div>

                      {/* Missed Questions & Remedial Trigger (Graded rows only) */}
                      {isGraded && (
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                          <MissedQuestionsSelector
                            questions={questions}
                            selectedIds={missedIds}
                            onToggle={(qid) =>
                              handleToggleMissed(row.student_id, qid)
                            }
                          />

                          {missedIds.length > 0 && (
                            <button
                              type="button"
                              title="Save marks first if you just updated missed questions"
                              onClick={() =>
                                setRemedialStudentId(row.student_id)
                              }
                              className="mt-2 shrink-0 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100"
                            >
                              View Remedial ({missedIds.length})
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </form>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-gray-100 px-6 py-4">
            <p className="text-xs text-gray-500">
              Partial saves are allowed. Save marks before viewing newly toggled
              remedial notes.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={onClose}
                className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSaving || isLoading || rows.length === 0}
                onClick={handleSave}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {isSaving ? "Saving..." : "Save Marks"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Remedial Notes Modal */}
      <RemedialSheetModal
        testId={test.id}
        studentId={remedialStudentId}
        onClose={() => setRemedialStudentId(null)}
      />
    </>
  );
}
