import { useEffect, useMemo, useState } from 'react'
import Navbar from './components/Navbar.jsx'
import UploadZone from './components/UploadZone.jsx'
import LoadingSteps from './components/LoadingSteps.jsx'
import SummaryList from './components/SummaryList.jsx'
import ProgressCard from './components/ProgressCard.jsx'
import QuizToolbar from './components/QuizToolbar.jsx'
import QuestionCard from './components/QuestionCard.jsx'
import { analyzePdf, fetchQuota } from './api.js'

function defaultAnswer() {
  return { status: 'unanswered', selected: null, shortText: '', shortRevealed: false, isCorrect: null }
}

export default function App() {
  const [status, setStatus] = useState('idle') // idle | loading | done | error
  const [loadingStep, setLoadingStep] = useState(0)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const [answers, setAnswers] = useState({})
  const [quota, setQuota] = useState(null)

  // 남은 무료 횟수는 첫 진입 시 한 번 조회한다. /api/quota는 쿼터를 소모하지 않는다.
  useEffect(() => {
    let cancelled = false
    fetchQuota()
      .then((q) => {
        if (!cancelled) setQuota(q)
      })
      .catch(() => {
        // 조회 실패 시 배지를 숨기기만 하고 업로드는 막지 않는다.
      })
    return () => {
      cancelled = true
    }
  }, [])

  const questions = result?.questions ?? []
  const quotaExhausted = quota ? quota.remaining_quota <= 0 : false

  const answersArray = useMemo(
    () => questions.map((_, i) => answers[i] ?? defaultAnswer()),
    [questions, answers],
  )

  const completed = answersArray.filter((a) => a.status === 'answered').length
  const correctCount = answersArray.filter((a) => a.status === 'answered' && a.isCorrect).length
  const wrongCount = completed - correctCount
  const accuracy = completed > 0 ? Math.round((correctCount / completed) * 100) : 0

  const visibleQuestions = useMemo(() => {
    return questions
      .map((q, i) => ({ q, i, a: answersArray[i] }))
      .filter(({ a }) => filter === 'all' || (a.status === 'answered' && !a.isCorrect))
  }, [questions, answersArray, filter])

  const updateAnswer = (i, partial) => {
    setAnswers((prev) => ({
      ...prev,
      [i]: { ...defaultAnswer(), ...prev[i], ...partial },
    }))
  }

  const resetQuiz = () => {
    setAnswers({})
    setFilter('all')
  }

  const handleFile = async (file) => {
    setStatus('loading')
    setLoadingStep(0)
    setError('')
    setResult(null)
    setAnswers({})
    setFilter('all')

    const stepTimer = setTimeout(() => setLoadingStep(1), 1200)

    try {
      const data = await analyzePdf(file)
      setResult(data)
      setQuota({ remaining_quota: data.remaining_quota, daily_limit: data.daily_limit })
      setStatus('done')
    } catch (e) {
      setError(e.message || '알 수 없는 오류가 발생했습니다.')
      // 429처럼 서버가 남은 횟수를 함께 알려준 경우 배지도 즉시 갱신한다.
      if (e.quota) setQuota(e.quota)
      setStatus('error')
    } finally {
      clearTimeout(stepTimer)
    }
  }

  const handleNewUpload = () => {
    setStatus('idle')
    setResult(null)
    setError('')
    setAnswers({})
    setFilter('all')
  }

  return (
    <div className="min-h-full">
      <Navbar
        filename={status === 'done' ? result?.filename : null}
        onNewUpload={status === 'done' ? handleNewUpload : null}
        quota={quota}
      />

      {status !== 'done' && (
        <main className="mx-auto max-w-xl px-4 py-16 sm:py-24">
          <header className="mb-8 text-center">
            <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              강의록 PDF로 예상 문제 만들기
            </h1>
            <p className="mt-2 text-[13.5px] text-gray-500">
              전공 강의록 PDF를 업로드하면 주제별 벼락치기 노트와 페이지 출처가 달린 예상 문제 10개를
              만들어 드립니다.
            </p>
          </header>

          {status === 'idle' && (
            <>
              {quotaExhausted && (
                <div className="mb-4 rounded-xl border border-wrong-border bg-wrong-bg px-4 py-3">
                  <p className="text-[13.5px] font-semibold text-red-800">
                    오늘 무료 생성 횟수({quota.daily_limit}회)를 모두 사용했습니다.
                  </p>
                  <p className="mt-0.5 text-[13px] text-red-700">내일 다시 이용할 수 있어요.</p>
                </div>
              )}
              <UploadZone onFile={handleFile} disabled={quotaExhausted} />
            </>
          )}

          {status === 'loading' && <LoadingSteps step={loadingStep} />}

          {status === 'error' && (
            <div className="rounded-xl border border-wrong-border bg-wrong-bg p-5">
              <p className="text-sm font-semibold text-red-800">오류가 발생했습니다</p>
              <p className="mt-1 text-sm text-red-700">{error}</p>
              <button
                onClick={handleNewUpload}
                className="mt-4 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-gray-800"
              >
                다시 시도
              </button>
            </div>
          )}
        </main>
      )}

      {status === 'done' && result && (
        <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 md:flex-row md:items-start">
          {/* 좌측 패널: 진행률 + 주제별 벼락치기 노트 */}
          <aside className="thin-scrollbar w-full flex-none space-y-4 md:sticky md:top-[76px] md:max-h-[calc(100vh-96px)] md:w-[35%] md:overflow-y-auto md:pb-4">
            <ProgressCard total={questions.length} completed={completed} accuracy={accuracy} />
            <SummaryList summaries={result.summaries} />
          </aside>

          {/* 우측 패널: 예상 문제 풀기 */}
          <section className="min-w-0 flex-1 md:w-[65%]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">예상 문제 풀기</h2>
              {result.mock_mode && (
                <span className="rounded-full border border-line bg-canvas px-2.5 py-1 text-[11px] font-semibold text-gray-500">
                  MOCK 모드
                </span>
              )}
            </div>

            <QuizToolbar
              filter={filter}
              onFilterChange={setFilter}
              onReset={resetQuiz}
              wrongCount={wrongCount}
            />

            {visibleQuestions.length === 0 ? (
              <div className="rounded-xl border border-line bg-white p-8 text-center text-sm text-gray-400">
                {filter === 'wrong' ? '틀린 문제가 없습니다 🎉' : '문제가 없습니다.'}
              </div>
            ) : (
              <div className="space-y-3">
                {visibleQuestions.map(({ q, i, a }) => (
                  <QuestionCard key={i} q={q} index={i} answer={a} onAnswer={(p) => updateAnswer(i, p)} />
                ))}
              </div>
            )}
          </section>
        </main>
      )}
    </div>
  )
}
