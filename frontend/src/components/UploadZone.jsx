import { useCallback, useRef, useState } from 'react'

const MAX_MB = 10

export default function UploadZone({ onFile, disabled }) {
  const inputRef = useRef(null)
  const [dragOver, setDragOver] = useState(false)
  const [localError, setLocalError] = useState('')

  const validateAndSend = useCallback(
    (file) => {
      if (!file) return
      setLocalError('')
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        setLocalError('PDF 파일만 업로드할 수 있습니다.')
        return
      }
      if (file.size > MAX_MB * 1024 * 1024) {
        setLocalError(`파일이 너무 큽니다. 최대 ${MAX_MB}MB까지 업로드할 수 있습니다.`)
        return
      }
      onFile(file)
    },
    [onFile],
  )

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault()
          if (!disabled) setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          if (disabled) return
          validateAndSend(e.dataTransfer.files?.[0])
        }}
        onClick={() => !disabled && inputRef.current?.click()}
        className={[
          'cursor-pointer rounded-2xl border-2 border-dashed p-12 text-center transition-colors',
          disabled ? 'cursor-not-allowed opacity-60' : 'hover:border-brand/40 hover:bg-white',
          dragOver ? 'border-brand bg-white' : 'border-line bg-white/60',
        ].join(' ')}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          disabled={disabled}
          onChange={(e) => validateAndSend(e.target.files?.[0])}
        />
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-brand/10">
          <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6 text-brand">
            <path
              d="M12 16V4m0 0 4 4m-4-4-4 4M5 16v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <p className="text-base font-semibold text-ink">PDF 강의록을 드래그하거나 클릭해서 업로드</p>
        <p className="mt-1.5 text-sm text-gray-500">최대 {MAX_MB}MB, PDF 파일만 가능합니다</p>
      </div>
      {localError && <p className="mt-3 text-sm font-medium text-wrong">{localError}</p>}
    </div>
  )
}
