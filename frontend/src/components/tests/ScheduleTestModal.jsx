import { useMemo, useState } from "react";
import { useBatchMaterials } from "../../hooks/useBatchMaterials";
import { useGenerateTest } from "../../hooks/useTests";

const QUESTION_TYPES = [
  { value: "MCQ", label: "MCQ" },
  { value: "SHORT_ANSWER", label: "Short Answer" },
  { value: "LONG_ANSWER", label: "Long Answer" },
  { value: "FILL_IN_BLANK", label: "Fill in the Blank" },
  { value: "TRUE_FALSE", label: "True / False" },
];

const DEFAULT_SECTIONS = [
  {
    section: "Section A",
    question_type: "MCQ",
    count: 5,
    marks_per_question: 1,
  },
  {
    section: "Section B",
    question_type: "SHORT_ANSWER",
    count: 3,
    marks_per_question: 3,
  },
];

export default function ScheduleTestModal({
  isOpen,
  onClose,
  batch,
  onCreated,
}) {
  const [title, setTitle] = useState("");
  const [testDate, setTestDate] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [difficulty, setDifficulty] = useState("MEDIUM");
  const [instructions, setInstructions] = useState("Attempt all questions.");
  const [additionalNotes, setAdditionalNotes] = useState("");

  // Map of materialId -> array of selected topic strings ([] = All Topics)
  const [selectedMaterials, setSelectedMaterials] = useState({});
  const [sections, setSections] = useState(DEFAULT_SECTIONS);
  const [errorMsg, setErrorMsg] = useState("");

  const { data: materials = [], isLoading: loadingMaterials } =
    useBatchMaterials(batch.id);
  const { mutate: generateTest, isPending } = useGenerateTest(batch.id);

  const groupedMaterials = useMemo(() => {
    const map = {};
    for (const mat of materials) {
      const key = `${mat.class_name} • ${mat.subject_name}`;
      if (!map[key]) map[key] = [];
      map[key].push(mat);
    }
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [materials]);

  const { totalQuestions, totalMarks } = useMemo(() => {
    return sections.reduce(
      (acc, s) => ({
        totalQuestions: acc.totalQuestions + (Number(s.count) || 0),
        totalMarks:
          acc.totalMarks +
          (Number(s.count) || 0) * (Number(s.marks_per_question) || 0),
      }),
      { totalQuestions: 0, totalMarks: 0 },
    );
  }, [sections]);

  if (!isOpen) return null;

  const toggleMaterial = (matId) => {
    setSelectedMaterials((prev) => {
      const next = { ...prev };
      if (matId in next) {
        delete next[matId];
      } else {
        next[matId] = []; // Empty array = All Topics
      }
      return next;
    });
  };

  const toggleTopic = (matId, topicTitle) => {
    setSelectedMaterials((prev) => {
      const current = prev[matId] || [];
      const exists = current.includes(topicTitle);
      return {
        ...prev,
        [matId]: exists
          ? current.filter((t) => t !== topicTitle)
          : [...current, topicTitle],
      };
    });
  };

  const addSection = () => {
    const nextLetter = String.fromCharCode(65 + sections.length);
    setSections((prev) => [
      ...prev,
      {
        section: `Section ${nextLetter}`,
        question_type: "LONG_ANSWER",
        count: 2,
        marks_per_question: 5,
      },
    ]);
  };

  const updateSection = (idx, field, value) => {
    setSections((prev) =>
      prev.map((sec, i) => (i === idx ? { ...sec, [field]: value } : sec)),
    );
  };

  const removeSection = (idx) => {
    setSections((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");

    const materialEntries = Object.entries(selectedMaterials);
    if (!title.trim()) return setErrorMsg("Please enter a test title.");
    if (materialEntries.length === 0) {
      return setErrorMsg("Select at least one study material.");
    }
    if (sections.length === 0) {
      return setErrorMsg("Add at least one question section.");
    }

    const payload = {
      title: title.trim(),
      test_date: testDate || null,
      duration_minutes: Number(durationMinutes) || 45,
      difficulty,
      instructions: instructions.trim() || null,
      additional_notes: additionalNotes.trim() || null,
      materials: materialEntries.map(([material_id, selected_topics]) => ({
        material_id,
        selected_topics,
      })),
      sections: sections.map((s) => ({
        section: s.section.trim() || "Section",
        question_type: s.question_type,
        count: Number(s.count),
        marks_per_question: Number(s.marks_per_question),
      })),
    };

    generateTest(payload, {
      onSuccess: (created) => onCreated?.(created),
      onError: (err) => setErrorMsg(err.message || "Failed to generate test."),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <div>
            <h3 className="text-base font-semibold text-gray-900">
              Schedule &amp; Generate Test
            </h3>
            <p className="text-xs text-gray-500">
              Configure blueprint for {batch.name}
            </p>
          </div>
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            ✕
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-6 overflow-y-auto px-6 py-5"
        >
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {/* 1. Basic Metadata */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-gray-700">
                Test Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Unit Test 1 – Polynomials & Climate"
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">
                Test Date
              </label>
              <input
                type="date"
                value={testDate}
                onChange={(e) => setTestDate(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">
                  Duration (min)
                </label>
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">
                  Difficulty
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
                >
                  <option value="EASY">Easy</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HARD">Hard</option>
                  <option value="MIXED">Mixed</option>
                </select>
              </div>
            </div>
          </div>

          {/* 2. Source Materials & Topic Focus */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
              1. Source Materials &amp; Topic Focus
            </p>
            {loadingMaterials ? (
              <p className="text-xs text-gray-400">
                Loading assigned materials...
              </p>
            ) : groupedMaterials.length === 0 ? (
              <p className="rounded-lg border border-dashed border-gray-200 p-4 text-center text-xs text-gray-500">
                Assign at least one study material to this batch first.
              </p>
            ) : (
              <div className="space-y-4">
                {groupedMaterials.map(([groupLabel, items]) => (
                  <div key={groupLabel}>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                      {groupLabel}
                    </p>
                    <div className="space-y-2">
                      {items.map((mat) => {
                        const isChecked = mat.id in selectedMaterials;
                        const chosenTopics = selectedMaterials[mat.id] || [];
                        const outline = mat.extracted_topics || [];

                        return (
                          <div
                            key={mat.id}
                            className={`rounded-xl border p-3 transition-colors ${
                              isChecked
                                ? "border-slate-400 bg-slate-50/50"
                                : "border-gray-200"
                            }`}
                          >
                            <label className="flex cursor-pointer items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleMaterial(mat.id)}
                                className="h-4 w-4 rounded border-gray-300"
                              />
                              <span className="text-sm font-medium text-gray-900">
                                {mat.title}
                              </span>
                              {isChecked && (
                                <span className="ml-auto text-[11px] text-gray-500">
                                  {chosenTopics.length === 0
                                    ? "All Topics"
                                    : `${chosenTopics.length} selected`}
                                </span>
                              )}
                            </label>

                            {isChecked && outline.length > 0 && (
                              <div className="mt-2.5 flex flex-wrap gap-1.5 pl-6">
                                {outline.map((t, idx) => {
                                  const label =
                                    typeof t === "string" ? t : t.title;
                                  const active = chosenTopics.includes(label);
                                  return (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() => toggleTopic(mat.id, label)}
                                      className={`rounded-full border px-2.5 py-0.5 text-[11px] transition-colors ${
                                        active
                                          ? "border-slate-900 bg-slate-900 text-white"
                                          : "border-gray-200 bg-white text-gray-600 hover:border-gray-400"
                                      }`}
                                    >
                                      {label}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Dynamic Section Builder */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                2. Question Sections
              </p>
              <button
                type="button"
                onClick={addSection}
                className="text-xs font-medium text-blue-600 hover:text-blue-700"
              >
                + Add Section
              </button>
            </div>

            <div className="space-y-2">
              {sections.map((sec, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 items-center gap-2 rounded-lg border border-gray-200 p-2"
                >
                  <input
                    type="text"
                    value={sec.section}
                    onChange={(e) =>
                      updateSection(idx, "section", e.target.value)
                    }
                    className="col-span-3 rounded border border-gray-200 px-2 py-1.5 text-xs"
                  />
                  <select
                    value={sec.question_type}
                    onChange={(e) =>
                      updateSection(idx, "question_type", e.target.value)
                    }
                    className="col-span-4 rounded border border-gray-200 px-2 py-1.5 text-xs"
                  >
                    {QUESTION_TYPES.map((qt) => (
                      <option key={qt.value} value={qt.value}>
                        {qt.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={sec.count}
                    onChange={(e) =>
                      updateSection(idx, "count", e.target.value)
                    }
                    title="Questions"
                    className="col-span-2 rounded border border-gray-200 px-2 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    min={0.5}
                    max={20}
                    step={0.5}
                    value={sec.marks_per_question}
                    onChange={(e) =>
                      updateSection(idx, "marks_per_question", e.target.value)
                    }
                    title="Marks each"
                    className="col-span-2 rounded border border-gray-200 px-2 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => removeSection(idx)}
                    className="col-span-1 text-center text-xs text-gray-400 hover:text-red-600"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 4. Additional Instructions */}
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">
              Additional AI Instructions (Optional)
            </label>
            <textarea
              rows={2}
              value={additionalNotes}
              onChange={(e) => setAdditionalNotes(e.target.value)}
              placeholder="e.g., Include 2 numerical problems, keep wording simple for Class 8..."
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
            />
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-gray-100 px-6 py-4">
          <p className="text-xs font-medium text-gray-600">
            {totalQuestions} Questions • {totalMarks} Total Marks
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={onClose}
              className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={handleSubmit}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {isPending ? "Generating Paper..." : "Generate Draft"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
