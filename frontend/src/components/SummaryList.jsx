export default function SummaryList({ summary }) {
  if (!summary?.length) return null
  return (
    <section>
      <h2 className="mb-3 text-sm font-bold text-ink">핵심 요약</h2>
      <ul className="space-y-2.5">
        {summary.map((s, i) => (
          <li key={i} className="rounded-xl border border-line bg-white p-3.5">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[13.5px] leading-relaxed text-gray-800">{s.point}</p>
              <span className="mt-0.5 whitespace-nowrap rounded-full border border-line bg-canvas px-2 py-0.5 text-[11px] font-semibold text-gray-500">
                p.{s.page}
              </span>
            </div>
            <p className="mt-2 border-l-2 border-line pl-2.5 text-[12px] italic leading-snug text-gray-400">
              “{s.evidence}”
            </p>
            {!s.verified && (
              <p className="mt-1.5 text-[11px] font-medium text-wrong">
                ⚠ 근거 자동 검증 실패 — 원문과 직접 대조해 주세요.
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
