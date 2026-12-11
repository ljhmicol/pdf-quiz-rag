import { useEffect, useState } from 'react'

const STEPS = ['PDF 분석 중...', '문제 생성 중...']

// 실제 LLM 호출 시간은 매번 달라서 step만으로는 화면이 멈춘 것처럼 보일 수 있다.
// 그래서 독립적으로 도는 안내 문구를 추가로 보여준다.
const TIPS = [
  'PDF 텍스트를 페이지 단위로 읽고 있어요.',
  '내용을 주제별로 나누는 중이에요.',
  'AI가 예상 문제를 구성하고 있어요.',
  '문제와 해설의 근거 페이지를 대조하고 있어요.',
  '거의 다 됐어요. 조금만 기다려 주세요.',
]

export default function LoadingSteps({ step }) {
  const [elapsed, setElapsed] = useState(0)
  const [tipIndex, setTipIndex] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const timer = setInterval(() => setTipIndex((i) => (i + 1) % TIPS.length), 3500)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="rounded-2xl border border-line bg-white p-10 text-center">
      <div className="mx-auto mb-4 h-7 w-7 animate-spin rounded-full border-[3px] border-line border-t-brand" />
      <p className="text-[15px] font-semibold text-ink">{STEPS[step] ?? STEPS[0]}</p>
      <p className="mt-1.5 min-h-[1.2em] text-[12.5px] text-gray-500">{TIPS[tipIndex]}</p>
      <div className="mx-auto mt-4 flex w-44 justify-between gap-1">
        {STEPS.map((s, i) => (
          <div key={s} className={`h-1 flex-1 rounded-full ${i <= step ? 'bg-brand' : 'bg-line'}`} />
        ))}
      </div>
      <p className="mt-3 text-[11px] text-gray-400">경과 시간 {elapsed}초</p>
    </div>
  )
}
