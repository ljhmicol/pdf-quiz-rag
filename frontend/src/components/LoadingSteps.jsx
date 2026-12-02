const STEPS = ['PDF 분석 중...', '문제 생성 중...']

export default function LoadingSteps({ step }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-10 text-center">
      <div className="mx-auto mb-4 h-7 w-7 animate-spin rounded-full border-[3px] border-line border-t-ink" />
      <p className="text-[15px] font-semibold text-ink">{STEPS[step] ?? STEPS[0]}</p>
      <div className="mx-auto mt-4 flex w-44 justify-between gap-1">
        {STEPS.map((s, i) => (
          <div key={s} className={`h-1 flex-1 rounded-full ${i <= step ? 'bg-ink' : 'bg-line'}`} />
        ))}
      </div>
    </div>
  )
}
