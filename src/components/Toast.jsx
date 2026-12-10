import { CircleCheck, CircleAlert } from 'lucide-react'

// Polite live region: announced to screen readers without stealing focus.
export default function Toast({ msg, type, visible }) {
  return (
    <div className="toast-region" role="status" aria-live="polite" aria-atomic="true">
      {visible && msg && (
        <div key={msg} className={`toast${type === 'error' ? ' toast-error' : ''}`}>
          {type === 'error'
            ? <CircleAlert size={18} aria-hidden="true" />
            : <CircleCheck size={18} aria-hidden="true" />}
          <span>{msg}</span>
        </div>
      )}
    </div>
  )
}
