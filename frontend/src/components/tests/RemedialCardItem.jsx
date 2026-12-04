export default function RemedialCardItem({ item, index }) {
  const { card } = item;

  return (
    <div className="break-inside-avoid rounded-xl border border-gray-200 bg-white p-5 print:border-gray-300 print:p-4">
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
            Concept {index + 1} • Section {item.section} (Q{item.question_order}
            )
          </span>
          <h4 className="mt-0.5 text-sm font-bold text-gray-900">
            {card.concept}
          </h4>
        </div>
        {item.topic_tag && (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
            {item.topic_tag}
          </span>
        )}
      </div>

      {/* Simple Explanation */}
      <p className="mt-3 text-xs leading-relaxed text-gray-700">
        {card.simple_explanation}
      </p>

      {/* Key Points */}
      {card.key_points?.length > 0 && (
        <div className="mt-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
            Key Takeaways
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-gray-700">
            {card.key_points.map((pt, i) => (
              <li key={i}>{pt}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Common Mistake & Worked Example */}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
            Common Mistake
          </p>
          <p className="mt-1 text-xs text-amber-900">{card.common_mistake}</p>
        </div>

        <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
            Worked Example
          </p>
          <p className="mt-1 whitespace-pre-line text-xs text-emerald-950">
            {card.worked_example}
          </p>
        </div>
      </div>

      {/* Quick Self-Check */}
      {card.quick_check && (
        <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs">
          <p className="font-semibold text-slate-800">
            Quick Check:{" "}
            <span className="font-normal">{card.quick_check.question}</span>
          </p>
          <p className="mt-1 text-slate-600">
            <span className="font-semibold">Answer:</span>{" "}
            {card.quick_check.answer}
          </p>
        </div>
      )}
    </div>
  );
}
