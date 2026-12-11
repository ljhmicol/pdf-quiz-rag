export default function ProgressCard({ total, completed, accuracy }) {
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0
  const hasAccuracy = completed > 0

  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-semibold text-ink">
          {completed} / {total} 완료
        </p>
        <p className="text-sm font-semibold text-gray-500">
          정답률 {hasAccuracy ? `${accuracy}%` : '-'}
        </p>
      </div>
      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full bg-brand transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
