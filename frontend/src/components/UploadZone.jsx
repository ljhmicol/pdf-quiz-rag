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
          'cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition-colors',
          disabled ? 'cursor-not-allowed opacity-60' : 'hover:border-indigo-400 hover:bg-indigo-50/50',
          dragOver ? 'border-indigo-500 bg-indigo-50' : 'border-slate-300 bg-white',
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
        <p className="text-lg font-semibold text-slate-700">
          PDF 강의록을 여기에 드래그하거나 클릭해서 업로드하세요
        </p>
        <p className="mt-2 text-sm text-slate-500">최대 {MAX_MB}MB, PDF 파일만 가능합니다.</p>
      </div>
      {localError && <p className="mt-3 text-sm font-medium text-red-600">{localError}</p>}
    </div>
  )
}
