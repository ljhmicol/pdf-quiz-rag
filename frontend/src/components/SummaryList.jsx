import Diagram from './Diagram.jsx'

export default function SummaryList({ summaries }) {
  if (!summaries?.length) return null

  return (
    <section>
      <h2 className="mb-3 text-sm font-bold text-ink">주제별 벼락치기 노트</h2>
      <div className="space-y-3">
        {summaries.map((s, i) => (
          <article key={i} className="rounded-xl border border-line bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-[13.5px] font-bold leading-snug text-ink">{s.topic}</h3>
              <span className="mt-0.5 whitespace-nowrap rounded-full border border-line bg-canvas px-2 py-0.5 text-[11px] font-semibold text-gray-500">
                {s.pages}
              </span>
            </div>

            <ul className="mt-2.5 space-y-1.5">
              {s.key_points?.map((kp, j) => (
                <li key={j} className="flex gap-2 text-[13px] leading-relaxed text-gray-700">
                  <span className="mt-[7px] h-1 w-1 flex-none rounded-full bg-gray-400" />
                  <span>{kp}</span>
                </li>
              ))}
            </ul>

            {s.diagram && <Diagram code={s.diagram} />}

            {s.exam_tip && (
              <div className="mt-3 rounded-lg bg-canvas px-3 py-2.5">
                <p className="text-[10.5px] font-bold uppercase tracking-wide text-gray-400">
                  출제 포인트
                </p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-gray-700">{s.exam_tip}</p>
              </div>
            )}

            {!s.verified && (
              <p className="mt-2 text-[11px] font-medium text-wrong">
                ⚠ 근거 자동 검증 실패 — 원문과 직접 대조해 주세요.
              </p>
            )}
          </article>
        ))}
      </div>
    </section>
  )
}
