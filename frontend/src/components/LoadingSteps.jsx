const STEPS = ['PDF 분석 중...', '문제 생성 중...']

export default function LoadingSteps({ step }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
      <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      <p className="text-base font-medium text-slate-700">{STEPS[step] ?? STEPS[0]}</p>
      <div className="mx-auto mt-4 flex w-48 justify-between">
        {STEPS.map((s, i) => (
          <div
            key={s}
            className={`h-1.5 w-1/2 rounded-full ${i <= step ? 'bg-indigo-500' : 'bg-slate-200'} ${
              i === 0 ? 'mr-1' : ''
            }`}
          />
        ))}
      </div>
    </div>
  )
}
