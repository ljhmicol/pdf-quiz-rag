import { useState } from 'react'
import Modal from './Modal.jsx'
import { submitFeedback } from '../api.js'

export default function FeedbackModal({ open, onClose, onSubmitted }) {
  const [satisfaction, setSatisfaction] = useState('good')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  const handleSubmit = async () => {
    if (sending) return
    setSending(true)
    try {
      await submitFeedback(satisfaction, message.trim())
      setMessage('')
      setSatisfaction('good')
      onSubmitted?.(true)
      onClose()
    } catch {
      onSubmitted?.(false)
    } finally {
      setSending(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="의견 보내기" maxWidth="max-w-md">
      <div className="flex flex-col gap-3">
        <div className="flex gap-2">
          {[
            { value: 'good', label: '좋아요' },
            { value: 'bad', label: '아쉬워요' },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setSatisfaction(opt.value)}
              className={[
                'flex-1 rounded-xl border px-3 py-2 text-[13px] font-semibold transition-colors',
                satisfaction === opt.value
                  ? 'border-brand bg-brand text-brand-fg'
                  : 'border-line bg-white text-ink hover:bg-canvas',
              ].join(' ')}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value.slice(0, 1000))}
          placeholder="버그, 불편한 점, 바라는 기능 등 자유롭게 적어주세요."
          rows={5}
          className="w-full resize-none rounded-xl border border-line px-3 py-2 text-[13.5px] text-ink placeholder:text-gray-400 focus:border-ink focus:outline-none"
        />

        <button
          type="button"
          onClick={handleSubmit}
          disabled={sending}
          className="rounded-xl bg-brand px-4 py-2.5 text-[13.5px] font-semibold text-brand-fg transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {sending ? '전송 중...' : '의견 보내기'}
        </button>
      </div>
    </Modal>
  )
}
