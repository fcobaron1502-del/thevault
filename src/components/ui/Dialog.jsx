import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
let openCount = 0

/**
 * Accessible modal: moves focus in on open, keeps Tab inside, closes on Escape
 * (only the topmost dialog reacts) and returns focus to the opener on close.
 * Becomes a bottom sheet on small screens (see .dialog in index.css).
 */
export default function Dialog({
  open, onClose, size = 'md', title, eyebrow, label, role = 'dialog',
  children, footer, hideHeader = false, initialFocusRef, className = '',
}) {
  const panelRef = useRef(null)
  const titleId = useId()
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose })

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement
    openCount++
    document.body.classList.add('scroll-locked')

    const target = initialFocusRef?.current || panelRef.current?.querySelector('[data-autofocus]')
      || panelRef.current?.querySelector(FOCUSABLE) || panelRef.current
    target?.focus({ preventScroll: true })

    return () => {
      openCount--
      if (openCount === 0) document.body.classList.remove('scroll-locked')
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
