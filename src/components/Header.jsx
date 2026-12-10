import { useEffect, useRef, useState } from 'react'
import { Watch, Heart, LayoutGrid, Plus, Settings, LogOut } from 'lucide-react'

export function BrandMark() {
  return (
    <span className="brand">
      <span className="brand-mark" aria-hidden="true"><Watch size={18} strokeWidth={1.5} /></span>
      <span className="brand-name">The Vault</span>
    </span>
  )
}

const PAGES = [
  { id: 'collection', label: 'Collection', Icon: LayoutGrid },
  { id: 'wishlist',   label: 'Wishlist',   Icon: Heart },
]

function AccountMenu({ email, onSettings, onSignOut }) {
  const [open, setOpen] = useState(false)
  const anchorRef = useRef(null)
  const buttonRef = useRef(null)

  useEffect(() => {
    if (!open) return
    function onDown(e) { if (!anchorRef.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', onDown)
    anchorRef.current?.querySelector('[role="menuitem"]')?.focus()
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  function onKeyDown(e) {
    if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); buttonRef.current?.focus() }
    if (!open || !['ArrowDown', 'ArrowUp'].includes(e.key)) return
    e.preventDefault()
    const items = [...anchorRef.current.querySelectorAll('[role="menuitem"]')]
    const i = items.indexOf(document.activeElement)
    const next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length
    items[next]?.focus()
  }

  function choose(fn) { setOpen(false); fn() }

  return (
    <div className="menu-anchor" ref={anchorRef} onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        className="avatar-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        onClick={() => setOpen(v => !v)}
      >
        <span className="avatar" aria-hidden="true">{(email || '?').charAt(0)}</span>
      </button>
      {open && (
        <div className="menu" role="menu" aria-label="Account">
          <div className="menu-header">
            <div className="helper">Signed in as</div>
            <strong>{email}</strong>
          </div>
          <button type="button" role="menuitem" className="menu-item" onClick={() => choose(onSettings)}>
            <Settings size={18} aria-hidden="true" /> Settings
          </button>
          <div className="menu-sep" role="separator" />
          <button type="button" role="menuitem" className="menu-item" onClick={() => choose(onSignOut)}>
            <LogOut size={18} aria-hidden="true" /> Sign out
          </button>
        </div>
      )}
    </div>
  )
}

export default function Header({ user, currentPage, counts, onPageChange, onAddClick, onSettingsClick, onSignOut }) {
  return (
    <>
      <header className="app-header">
        <div className="app-header-inner">
          <BrandMark />

          <nav className="main-nav segmented" aria-label="Lists">
            {PAGES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className="segmented-option"
                aria-current={currentPage === id ? 'page' : undefined}
                onClick={() => onPageChange(id)}
              >
                {label}
                <span className="count">{counts[id]}</span>
              </button>
            ))}
          </nav>

          <div className="header-actions">
            <button type="button" className="btn btn-primary btn-add" onClick={onAddClick} aria-label="Add watch">
              <Plus size={18} aria-hidden="true" />
              <span className="add-label">Add watch</span>
            </button>
            <AccountMenu email={user?.email} onSettings={onSettingsClick} onSignOut={onSignOut} />
          </div>
        </div>
      </header>

      <nav className="bottom-nav" aria-label="Lists">
        {PAGES.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className="bottom-nav-item"
            aria-current={currentPage === id ? 'page' : undefined}
            onClick={() => onPageChange(id)}
          >
            <Icon size={22} strokeWidth={currentPage === id ? 2 : 1.5} aria-hidden="true" />
            {label} ({counts[id]})
          </button>
        ))}
      </nav>
    </>
  )
}
