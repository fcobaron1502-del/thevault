import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
const stack = [] // open dialogs, topmost last

// Each open dialog owns a history entry, so the phone's back button or gesture
// closes the top dialog instead of leaving the app.
window.addEventListener('popstate', e => {
  const top = stack.at(-1)
  if (top && top.id !== e.state?.dialog) {
    // Keep the entry until the dialog really closes: it may be busy, or ask about unsaved changes first.
    window.history.pushState({ dialog: top.id }, '')
    ;(top.back.current || top.close.current)?.()
  } else if (e.state?.dialog && !stack.some(d => d.id === e.state.dialog)) {
    window.history.back() // left behind by a dialog that closed while a page change sat on top of it
  }
})

/**
 * Accessible modal: moves focus in on open, keeps Tab inside, closes on Escape
 * or the back button (only the topmost dialog reacts) and returns focus to the
 * opener on close. Becomes a bottom sheet on small screens (see .dialog in index.css).
 */
export default function Dialog({
  open, onClose, onBack, size = 'md', title, eyebrow, label, role = 'dialog',
  children, footer, hideHeader = false, initialFocusRef, className = '',
}) {
  const panelRef = useRef(null)
  const titleId = useId()
  const onCloseRef = useRef(onClose)
  const onBackRef = useRef(onBack) // the back button runs this instead of onClose, e.g. to go back a step
  useEffect(() => { onCloseRef.current = onClose; onBackRef.current = onBack })

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement
    const entry = { id: titleId, close: onCloseRef, back: onBackRef }
    stack.push(entry)
    window.history.pushState({ dialog: titleId }, '')
    document.body.classList.add('scroll-locked')

    const target = initialFocusRef?.current || panelRef.current?.querySelector('[data-autofocus]')
      || panelRef.current?.querySelector(FOCUSABLE) || panelRef.current
    target?.focus({ preventScroll: true })

    return () => {
      stack.splice(stack.indexOf(entry), 1)
      if (!stack.length) document.body.classList.remove('scroll-locked')
      if (window.history.state?.dialog === titleId) window.history.back() // closed in the app: drop its entry
      if (opener && typeof opener.focus === 'function' && document.contains(opener)) opener.focus({ preventScroll: true })
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onCloseRef.current?.()
      return
    }
    if (e.key !== 'Tab') return
    const items = [...panelRef.current.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent !== null)
    if (!items.length) { e.preventDefault(); return }
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }

  return createPortal(
    <div
      className="dialog-root"
      onMouseDown={e => { if (e.target === e.currentTarget) onClose?.() }}
    >
      <div
        ref={panelRef}
        className={`dialog dialog-${size} ${className}`}
        role={role}
        aria-modal="true"
        aria-labelledby={title && !hideHeader ? titleId : undefined}
        aria-label={hideHeader || !title ? label || title : undefined}
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        {!hideHeader && (
          <div className="dialog-header">
            <div>
              {eyebrow && <div className="eyebrow">{eyebrow}</div>}
              <h2 id={titleId} className="dialog-title">{title}</h2>
            </div>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        )}
        {children}
        {footer && <div className="dialog-footer">{footer}</div>}
      </div>
    </div>,
    document.body
  )
}
