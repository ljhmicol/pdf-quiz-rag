import { useEffect, useRef, useState } from 'react'

let mermaidPromise = null

/** mermaid는 번들이 크므로 다이어그램이 실제로 있을 때만 동적 import 하고,
 *  initialize는 앱 전체에서 한 번만 수행한다. */
function loadMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid').then(({ default: mermaid }) => {
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        fontFamily: '"Pretendard Variable", Pretendard, system-ui, sans-serif',
        // ExamLens 모노톤 테마에 맞춘 중립 색상
        theme: 'base',
        themeVariables: {
          background: '#FFFFFF',
          primaryColor: '#FFFFFF',
          primaryBorderColor: '#D1D5DB',
          primaryTextColor: '#111827',
          lineColor: '#9CA3AF',
          secondaryColor: '#FAFAFA',
          tertiaryColor: '#FAFAFA',
          fontSize: '13px',
        },
      })
      return mermaid
    })
  }
  return mermaidPromise
}

let diagramSeq = 0

export default function Diagram({ code }) {
  const [svg, setSvg] = useState('')
  const [failed, setFailed] = useState(false)
  const idRef = useRef(`examlens-diagram-${(diagramSeq += 1)}`)

  useEffect(() => {
    if (!code) return
    let cancelled = false

    // parse와 render 모두 throw할 수 있으므로 둘 다 한 try로 감싼다.
    // 실패하면 아무것도 렌더링하지 않고 조용히 숨긴다.
    ;(async () => {
      try {
        const mermaid = await loadMermaid()
        const { svg: rendered } = await mermaid.render(idRef.current, code)
        if (!cancelled) {
          setSvg(rendered)
          setFailed(false)
        }
      } catch {
        if (!cancelled) {
          setSvg('')
          setFailed(true)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [code])

  if (!code || failed || !svg) return null

  return (
    <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-white p-3">
      <div className="[&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full" dangerouslySetInnerHTML={{ __html: svg }} />
    </div>
  )
}
