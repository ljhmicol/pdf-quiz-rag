/** 노션 등에 바로 붙여넣기 좋은 마크다운으로 변환한다. */
export function summariesToMarkdown(summaries, filename) {
  const lines = []
  lines.push(`# 벼락치기 노트${filename ? ` — ${filename}` : ''}`)
  lines.push('')

  ;(summaries ?? []).forEach((s, i) => {
    lines.push(`## ${i + 1}. ${s.topic}`)
    lines.push('')
    lines.push(`\`${s.pages}\``)
    lines.push('')

    ;(s.key_points ?? []).forEach((kp) => lines.push(`- ${kp}`))
    lines.push('')

    if (s.diagram) {
      lines.push('```mermaid')
      lines.push(s.diagram)
      lines.push('```')
      lines.push('')
    }

    if (s.exam_tip) {
      lines.push(`> **출제 포인트** ${s.exam_tip}`)
      lines.push('')
    }
  })

  return lines.join('\n').trimEnd() + '\n'
}
