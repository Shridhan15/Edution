export default function MissedQuestionsSelector({
  questions = [],
  selectedIds = [],
  onToggle,
  disabled = false,
}) {
  if (!questions.length) return null;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-medium text-gray-400 mr-1">
        Missed:
      </span>
      {questions.map((q, idx) => {
        const isSelected = selectedIds.includes(q.id);
        return (
          <button
            key={q.id}
            type="button"
            disabled={disabled}
            onClick={() => onToggle(q.id)}
            title={
              q.topic_tag
                ? `Q${idx + 1}: ${q.topic_tag}`
                : `Question ${idx + 1}`
            }
            className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors disabled:opacity-40 ${
              isSelected
                ? "border-rose-300 bg-rose-50 text-rose-700"
                : "border-gray-200 bg-white text-gray-500 hover:bg-gray-50"
            }`}
          >
            Q{idx + 1}
          </button>
        );
      })}
    </div>
  );
}
