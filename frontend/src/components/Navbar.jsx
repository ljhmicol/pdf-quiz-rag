export default function Navbar({ filename, onNewUpload }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/80 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink text-sm font-bold text-white">
            E
          </span>
          <span className="text-[15px] font-bold tracking-tight text-ink">ExamLens</span>
        </div>

        <div className="flex items-center gap-3">
          {filename && (
            <span className="hidden max-w-[220px] truncate rounded-full border border-line bg-canvas px-3 py-1 text-xs font-medium text-gray-600 sm:inline-block">
              {filename}
            </span>
          )}
          {onNewUpload && (
            <button
              onClick={onNewUpload}
              className="rounded-full bg-ink px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-gray-800"
            >
              새 PDF 업로드
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
