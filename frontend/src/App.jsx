import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Analytics } from '@vercel/analytics/react'
import Navbar from './components/Navbar.jsx'
import UploadZone from './components/UploadZone.jsx'
import LoadingSteps from './components/LoadingSteps.jsx'
import SummaryList from './components/SummaryList.jsx'
import ProgressCard from './components/ProgressCard.jsx'
import QuizToolbar from './components/QuizToolbar.jsx'
import QuestionCard from './components/QuestionCard.jsx'
import PrintSheet from './components/PrintSheet.jsx'
import Toast from './components/Toast.jsx'
import FeedbackModal from './components/FeedbackModal.jsx'
import branding from './branding.config.js'
import { analyzePdf, fetchQuota, submitWaitlist } from './api.js'
import { loadState, saveState, clearState } from './storage.js'
import { summariesToMarkdown } from './notesMarkdown.js'

// B2B(학원 납품) 모드에서는 "강의록"보다 학원 수업 교재에 어울리는 표현을 쓴다.
const HERO_TITLE = branding.IS_B2B_MODE ? '교재 PDF로 시험지·해설지 만들기' : '강의록 PDF로 예상 문제 만들기'
const HERO_SUBTITLE = branding.IS_B2B_MODE
  ? '수업 교재 PDF를 업로드하면 단원별 핵심 요약 노트와 페이지 출처가 담긴 예상 문제 10개를 만들어 드려요.'
  : '전공 강의록 PDF를 업로드하면 주제별 벼락치기 노트와 페이지 출처가 달린 예상 문제 10개를 만들어 드립니다.'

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
  const [examMode, setExamMode] = useState(false)
  const [toast, setToast] = useState(null)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [waitlistContact, setWaitlistContact] = useState('')
  const [waitlistSent, setWaitlistSent] = useState(false)
  const [waitlistSending, setWaitlistSending] = useState(false)
  const [printMode, setPrintMode] = useState(null) // null | 'exam' | 'answer'

  // 복원이 끝나기 전에는 절대 저장하지 않는다. 그렇지 않으면 초기 빈 상태가
  // 저장된 작업 내용을 덮어써 버린다.
  const hydrated = useRef(false)

  // 1) 새로고침 복원: 저장된 분석 결과와 풀이 상태를 되살린다.
  useEffect(() => {
    const saved = loadState()
    if (saved) {
      setResult(saved.result)
      setAnswers(saved.answers)
      setStatus('done')
    }
    hydrated.current = true
  }, [])

  // 2) 남은 무료 횟수는 항상 서버에서 다시 조회한다 -- 저장된 값은 날짜가 바뀌거나
  //    서버가 재시작되면 낡은 값이 된다. /api/quota는 쿼터를 소모하지 않는다.
  //    B2B 모드(학원 단독 납품)에서는 쿼터 배지 자체를 숨기므로 조회할 필요가 없다.
  useEffect(() => {
    if (branding.IS_B2B_MODE) return
    let cancelled = false
    fetchQuota()
      .then((q) => {
        if (!cancelled) setQuota(q)
      })
      .catch(() => {
        // 조회 실패 시 배지만 숨기고 업로드는 막지 않는다.
      })
    return () => {
      cancelled = true
    }
  }, [])

  // 4) 시험지/해설지 인쇄: printMode가 바뀌면 body에 클래스를 붙여 평소 화면을
  //    숨기고(index.css), 렌더링이 끝난 뒤(rAF) window.print()를 호출한다.
  //    먼저 호출하면 아직 안 그려진 빈 시트가 찍힌다.
  useEffect(() => {
    document.body.classList.toggle('printing-sheet', !!printMode)
    if (!printMode) return
    const raf = requestAnimationFrame(() => window.print())
    return () => cancelAnimationFrame(raf)
  }, [printMode])

  useEffect(() => {
    const onAfterPrint = () => setPrintMode(null)
    window.addEventListener('afterprint', onAfterPrint)
    return () => window.removeEventListener('afterprint', onAfterPrint)
  }, [])

  // 3) 결과/풀이 상태가 바뀌면 자동 저장 (복원 완료 후에만).
  useEffect(() => {
    if (!hydrated.current) return
    if (!result) return
    saveState({ result, answers })
  }, [result, answers])

  const questions = result?.questions ?? []
  const quotaExhausted = !branding.IS_B2B_MODE && quota ? quota.remaining_quota <= 0 : false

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
    // 새 파일을 올리는 순간이 저장분을 덮어쓰는 유일한 시점이다.
    clearState()

    const stepTimer = setTimeout(() => setLoadingStep(1), 1200)

    try {
      const data = await analyzePdf(file)
      setResult(data)
      setQuota({ remaining_quota: data.remaining_quota, daily_limit: data.daily_limit })
      setStatus('done')
    } catch (e) {
      setError(e.message || '알 수 없는 오류가 발생했습니다.')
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
    setExamMode(false)
    clearState()
  }

  const handleCopyNotes = useCallback(async () => {
    const md = summariesToMarkdown(result?.summaries, result?.filename)
    try {
      await navigator.clipboard.writeText(md)
      setToast({ kind: 'ok', message: '복사되었습니다' })
    } catch {
      setToast({ kind: 'error', message: '복사에 실패했습니다. 브라우저 권한을 확인해 주세요.' })
    }
  }, [result])

  const handlePrint = useCallback(() => {
    window.print()
  }, [])

  const handleWaitlistSubmit = async () => {
    if (waitlistSending || waitlistSent) return
    setWaitlistSending(true)
    try {
      await submitWaitlist(waitlistContact.trim())
      setWaitlistSent(true)
      setToast({ kind: 'ok', message: '알림 신청이 접수되었습니다' })
    } catch {
      setToast({ kind: 'error', message: '신청에 실패했습니다. 다시 시도해 주세요.' })
    } finally {
      setWaitlistSending(false)
    }
  }

  return (
    <div className="min-h-full">
      {!branding.IS_B2B_MODE && <Analytics />}
      <Navbar
        filename={status === 'done' ? result?.filename : null}
        onNewUpload={status === 'done' ? handleNewUpload : null}
        quota={quota}
        examMode={examMode}
        onToggleExamMode={status === 'done' ? () => setExamMode((v) => !v) : null}
      />

      {status !== 'done' && (
        <main className="mx-auto max-w-xl px-4 py-16 sm:py-24">
          <header className="mb-8 text-center">
            <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">{HERO_TITLE}</h1>
            <p className="mt-2 text-[13.5px] text-gray-500">{HERO_SUBTITLE}</p>
          </header>

          {status === 'idle' && (
            <>
              {quotaExhausted && (
                <div className="mb-4 rounded-xl border border-wrong-border bg-wrong-bg px-4 py-3">
                  <p className="text-[13.5px] font-semibold text-red-800">
                    오늘 무료 생성 횟수({quota.daily_limit}회)를 모두 사용했습니다.
                  </p>
                  <p className="mt-0.5 text-[13px] text-red-700">내일 다시 이용할 수 있어요.</p>

                  <div className="no-print mt-3 border-t border-wrong-border pt-3">
                    {waitlistSent ? (
                      <p className="text-[13px] font-semibold text-red-800">
                        신청 완료! 출시되면 알려드릴게요 🙌
                      </p>
                    ) : (
                      <>
                        <p className="text-[13px] font-semibold text-red-800">
                          시험 기간 무제한 패스(출시 예정) 알림 받기
                        </p>
                        <div className="mt-2 flex gap-2">
                          <input
                            type="text"
                            value={waitlistContact}
                            onChange={(e) => setWaitlistContact(e.target.value.slice(0, 200))}
                            placeholder="이메일 또는 연락처 (선택)"
                            className="min-w-0 flex-1 rounded-lg border border-wrong-border bg-white px-3 py-2 text-[13px] text-ink placeholder:text-gray-400 focus:border-ink focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleWaitlistSubmit}
                            disabled={waitlistSending}
                            className="flex-none rounded-lg bg-ink px-3 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                          >
                            {waitlistSending ? '전송 중...' : '알림 받기'}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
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
                className="mt-4 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-brand-fg transition-colors hover:bg-brand-hover"
              >
                다시 시도
              </button>
            </div>
          )}
        </main>
      )}

      {status === 'done' && result && (
        <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 md:flex-row md:items-start">
          {/* 좌측 패널: 진행률 + 주제별 벼락치기 노트.
              시험 모드에서는 언마운트하지 않고 숨긴다 -- 토글을 되돌릴 때
              Mermaid 다이어그램을 전부 다시 렌더링하지 않기 위함이다. */}
          <aside
            className={[
              'thin-scrollbar w-full flex-none space-y-4 md:sticky md:top-[76px] md:max-h-[calc(100vh-96px)] md:overflow-y-auto md:pb-4',
              examMode ? 'hidden' : 'md:w-[35%]',
            ].join(' ')}
          >
            <ProgressCard total={questions.length} completed={completed} accuracy={accuracy} />
            <SummaryList
              summaries={result.summaries}
              sessionId={result.session_id}
              previewPages={result.preview_pages}
              onCopy={handleCopyNotes}
              onPrint={handlePrint}
            />
          </aside>

          {/* 우측 패널: 예상 문제 풀기. 시험 모드면 중앙에 넓게 배치된다. */}
          <section className={examMode ? 'mx-auto min-w-0 w-full max-w-3xl' : 'min-w-0 flex-1 md:w-[65%]'}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">예상 문제 풀기</h2>
              {result.mock_mode && (
                <span className="rounded-full border border-line bg-canvas px-2.5 py-1 text-[11px] font-semibold text-gray-500">
                  MOCK 모드
                </span>
              )}
            </div>

            {/* 시험 모드에서는 좌측 패널이 숨겨지므로 진행률을 이쪽으로 옮겨 보여준다. */}
            {examMode && (
              <div className="mb-4">
                <ProgressCard total={questions.length} completed={completed} accuracy={accuracy} />
              </div>
            )}

            <QuizToolbar
              filter={filter}
              onFilterChange={setFilter}
              onReset={resetQuiz}
              wrongCount={wrongCount}
              onPrintExam={() => setPrintMode('exam')}
              onPrintAnswer={() => setPrintMode('answer')}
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

      {status === 'done' && result && (
        <>
          <PrintSheet mode="exam" active={printMode === 'exam'} questions={questions} filename={result.filename} />
          <PrintSheet mode="answer" active={printMode === 'answer'} questions={questions} filename={result.filename} />
        </>
      )}

      {!branding.IS_B2B_MODE && (
        <>
          <footer className="no-print mx-auto max-w-6xl px-4 py-6 text-center">
            <button
              type="button"
              onClick={() => setFeedbackOpen(true)}
              className="text-[12.5px] font-semibold text-gray-400 underline-offset-2 transition-colors hover:text-ink hover:underline"
            >
              의견 보내기
            </button>
          </footer>

          <FeedbackModal
            open={feedbackOpen}
            onClose={() => setFeedbackOpen(false)}
            onSubmitted={(ok) =>
              setToast(
                ok
                  ? { kind: 'ok', message: '의견이 전달되었습니다. 감사합니다!' }
                  : { kind: 'error', message: '전송에 실패했습니다. 다시 시도해 주세요.' },
              )
            }
          />
        </>
      )}

      <Toast toast={toast} onDone={() => setToast(null)} />
    </div>
  )
}
