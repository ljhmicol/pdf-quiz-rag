export default function SummaryList({ summary }) {
  if (!summary?.length) return null
  return (
    <section className="mb-8">
      <h2 className="mb-3 text-xl font-bold text-slate-800">핵심 요약</h2>
      <ul className="space-y-3">
        {summary.map((s, i) => (
          <li key={i} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <p className="text-slate-800">{s.point}</p>
              <span className="whitespace-nowrap rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                p.{s.page}
              </span>
            </div>
            <p className="mt-2 border-l-2 border-slate-200 pl-3 text-sm italic text-slate-500">
              “{s.evidence}”
            </p>
            {!s.verified && (
              <p className="mt-1 text-xs font-medium text-amber-600">
                ⚠ 근거 자동 검증 실패 — 원문과 직접 대조해 주세요.
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
