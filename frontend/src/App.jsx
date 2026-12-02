import { useMemo, useState } from 'react'
import UploadZone from './components/UploadZone.jsx'
import LoadingSteps from './components/LoadingSteps.jsx'
import SummaryList from './components/SummaryList.jsx'
import QuestionFilter from './components/QuestionFilter.jsx'
import QuestionCard from './components/QuestionCard.jsx'
import { analyzePdf } from './api.js'

export default function App() {
  const [status, setStatus] = useState('idle') // idle | loading | done | error
  const [loadingStep, setLoadingStep] = useState(0)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')

  const filteredQuestions = useMemo(() => {
    if (!result) return []
    if (filter === 'all') return result.questions
    return result.questions.filter((q) => q.type === filter)
  }, [result, filter])

  const handleFile = async (file) => {
    setStatus('loading')
    setLoadingStep(0)
    setError('')
    setResult(null)

    const stepTimer = setTimeout(() => setLoadingStep(1), 1200)

    try {
      const data = await analyzePdf(file)
      setResult(data)
      setStatus('done')
    } catch (e) {
      setError(e.message || '알 수 없는 오류가 발생했습니다.')
      setStatus('error')
    } finally {
      clearTimeout(stepTimer)
    }
  }

  const reset = () => {
    setStatus('idle')
    setResult(null)
    setError('')
    setFilter('all')
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <header className="mb-8 text-center">
        <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
          강의록 PDF → 예상 문제 생성기
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          전공 강의록 PDF를 업로드하면 핵심 요약과 페이지 출처가 달린 예상 문제 10개를 만들어 드립니다.
        </p>
      </header>

      {status === 'idle' && <UploadZone onFile={handleFile} disabled={false} />}

      {status === 'loading' && <LoadingSteps step={loadingStep} />}

      {status === 'error' && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5">
          <p className="font-semibold text-red-700">오류가 발생했습니다</p>
          <p className="mt-1 text-sm text-red-600">{error}</p>
          <button
            onClick={reset}
            className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            다시 시도
          </button>
        </div>
      )}

      {status === 'done' && result && (
        <div>
          <div className="mb-6 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
            <div className="text-sm text-slate-600">
              <span className="font-semibold text-slate-800">{result.filename}</span> · 총{' '}
              {result.page_count}페이지
              {result.mock_mode && (
                <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">
                  MOCK 모드
                </span>
              )}
            </div>
            <button
              onClick={reset}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
            >
              새 파일 업로드
            </button>
          </div>

          <SummaryList summary={result.summary} />

          <section>
            <h2 className="mb-3 text-xl font-bold text-slate-800">예상 문제 ({filteredQuestions.length})</h2>
            <QuestionFilter value={filter} onChange={setFilter} />
            <div className="space-y-3">
              {filteredQuestions.map((q, i) => (
                <QuestionCard key={i} q={q} index={i} />
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
