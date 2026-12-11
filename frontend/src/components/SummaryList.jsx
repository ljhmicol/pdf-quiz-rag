import Diagram from './Diagram.jsx'
import SlidePreview from './SlidePreview.jsx'
import branding from '../branding.config.js'

// B2B(학원 납품) 모드에서는 "벼락치기"보다 수업 자료에 어울리는 표현을 쓴다.
const NOTES_TITLE = branding.IS_B2B_MODE ? '단원별 핵심 요약 노트' : '주제별 벼락치기 노트'

export default function SummaryList({ summaries, sessionId, previewPages, onCopy, onPrint }) {
  if (!summaries?.length) return null

  const availableFor = (s) => {
    const pages = []
    for (let p = s.page_start; p <= s.page_end; p += 1) {
      if (!previewPages || previewPages.includes(p)) pages.push(p)
    }
    return pages
  }

  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-ink">{NOTES_TITLE}</h2>
        <div className="no-print flex gap-1.5">
          <button
            onClick={onCopy}
            className="rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-gray-600 transition-colors hover:border-ink/30 hover:text-ink"
          >
            노트 복사
          </button>
          <button
            onClick={onPrint}
            className="rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-gray-600 transition-colors hover:border-ink/30 hover:text-ink"
          >
            인쇄 / PDF 저장
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {summaries.map((s, i) => (
          <article key={i} className="rounded-xl border border-line bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-[13.5px] font-bold leading-snug text-ink">{s.topic}</h3>
              <div className="flex flex-none items-center gap-1.5">
                <span className="whitespace-nowrap rounded-full border border-line bg-canvas px-2 py-0.5 text-[11px] font-semibold text-gray-500">
                  {s.pages}
                </span>
                <SlidePreview sessionId={sessionId} pages={availableFor(s)} label={s.topic} />
              </div>
            </div>

            <ul className="mt-2.5 space-y-1.5">
              {s.key_points?.map((kp, j) => (
                <li key={j} className="flex gap-2 text-[13px] leading-relaxed text-gray-700">
                  <span className="mt-[7px] h-1 w-1 flex-none rounded-full bg-gray-400" />
                  <span>{kp}</span>
                </li>
              ))}
            </ul>

            {s.diagram && <Diagram code={s.diagram} topic={s.topic} />}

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
