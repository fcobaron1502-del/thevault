import { useState, useEffect, useRef } from 'react'
import {
  X, Camera, Upload, Link, Trash2, Pencil, Sparkles, RefreshCw, Check, Watch, CircleAlert, ArrowRight, ClipboardPaste,
} from 'lucide-react'
import Dialog from './ui/Dialog'
import { searchWatchDataGrounded, normalizeSpecs } from '../lib/gemini'
import { compressImage } from '../utils/imageUtils'
import { updateWatch } from '../lib/db'
import { uploadPhoto, removePhoto, usePhotoUrl } from '../lib/photos'

const SPEC_FIELDS = [
  ['Case diameter',    'case_diameter'],
  ['Thickness',        'case_thickness'],
  ['Case material',    'case_material'],
  ['Crystal',          'crystal'],
  ['Movement',         'movement'],
  ['Power reserve',    'power_reserve'],
  ['Water resistance', 'water_resistance'],
  ['Lug width',        'lug_width'],
  ['Dial',             'dial'],
  ['Bracelet / strap', 'bracelet'],
]
const DETAIL_FIELDS = [['Brand', 'brand'], ['Model', 'model'], ['Reference', 'ref'], ['Year', 'year']]
const known = v => v && v !== '—'

function toDraft(watch) {
  const specs = watch.specs || {}
  return {
    brand: watch.brand, model: watch.model, ref: watch.ref, year: watch.year,
    description: specs.description || '',
    ...Object.fromEntries(SPEC_FIELDS.map(([, k]) => [k, known(specs[k]) ? specs[k] : ''])),
  }
}

function PhotoMenu({ hasImage, onUpload, onPaste, onUrl, onRemove }) {
  const [open, setOpen] = useState(false)
  const [urlMode, setUrlMode] = useState(false)
  const [url, setUrl] = useState('')
  const anchorRef = useRef(null)

  useEffect(() => {
    if (!open) return
    function onDown(e) { if (!anchorRef.current?.contains(e.target)) { setOpen(false); setUrlMode(false) } }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  function close() { setOpen(false); setUrlMode(false); setUrl('') }

  return (
    <div
      className="photo-actions menu-anchor"
      ref={anchorRef}
      onKeyDown={e => { if (e.key === 'Escape' && open) { e.stopPropagation(); close() } }}
    >
      <button type="button" className="btn btn-sm" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(v => !v)}>
        <Camera size={16} aria-hidden="true" /> {hasImage ? 'Change photo' : 'Add photo'}
      </button>
      {open && (
        <div className="menu" role="menu" aria-label="Photo">
          {!urlMode ? (
            <>
              <label className="menu-item file-btn" role="menuitem">
                <Upload size={18} aria-hidden="true" /> Upload from device
                <input type="file" accept="image/*" onChange={e => { close(); onUpload(e) }} aria-label="Upload from device" />
              </label>
              {navigator.clipboard?.read && (
                <button type="button" role="menuitem" className="menu-item" onClick={() => { close(); onPaste() }}>
                  <ClipboardPaste size={18} aria-hidden="true" /> Paste photo
                </button>
              )}
              <button type="button" role="menuitem" className="menu-item" onClick={() => setUrlMode(true)}>
                <Link size={18} aria-hidden="true" /> Use an image URL
              </button>
              {hasImage && (
                <>
                  <div className="menu-sep" role="separator" />
                  <button type="button" role="menuitem" className="menu-item" onClick={() => { close(); onRemove() }}>
                    <Trash2 size={18} aria-hidden="true" /> Remove photo
                  </button>
                </>
              )}
            </>
          ) : (
            <form className="url-form" onSubmit={e => { e.preventDefault(); if (url.trim()) { onUrl(url.trim()); close() } }}>
              <input
                className="input" type="url" placeholder="https://…" aria-label="Image URL"
                value={url} onChange={e => setUrl(e.target.value)} autoFocus
              />
              <button type="submit" className="btn btn-primary btn-sm" disabled={!url.trim()}>Use</button>
            </form>
          )}
        </div>
      )}
    </div>
  )
}

// Mounted fresh for each watch that is opened (see App).
export default function ProfileModal({ watchId, watches, onClose, onDeleteRequest, onWatchUpdated, showToast }) {
  const watch = watches.find(w => w.id === watchId) || null
  const imageSrc = usePhotoUrl(watch?.image)
  const [imgFailed, setImgFailed] = useState(null)

  const [specsState, setSpecsState] = useState(watch?.specs ? 'loaded' : 'loading') // 'loading' | 'loaded' | 'error'
  const [specsError, setSpecsError] = useState('')
  const [notes, setNotes] = useState(watch?.notes || '')
  const [notesStatus, setNotesStatus] = useState('idle') // 'idle' | 'saving' | 'saved' | 'error'
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(null)
  const [draftErrors, setDraftErrors] = useState({})
  const [busy, setBusy] = useState(null) // 'photo' | 'save' | 'move' | null
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  // Older rows (and some imports) have no specs yet: fetch them once on open.
  useEffect(() => {
    if (watch && !watch.specs) fetchSpecs()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Ctrl+V / Cmd+V with a copied photo sets it, unless you're typing in a field.
  useEffect(() => {
    function onPaste(e) {
      if (editing || busy || e.target.closest?.('input, textarea')) return
      const file = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith('image/'))
      if (file) { e.preventDefault(); savePhoto(file) }
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }) // re-bound each render, so it always sees the current watch

  if (!watch) return null

  // Each save sends only the fields it changes, so a slow save can't undo a newer one.
  async function fetchSpecs() {
    setSpecsState('loading'); setSpecsError('')
    try {
      const data = await searchWatchDataGrounded(`${watch.brand} ${watch.model} ${watch.ref || ''}`.trim())
      onWatchUpdated(await updateWatch({ id: watch.id, specs: normalizeSpecs(data) }))
      setSpecsState('loaded')
    } catch (err) {
      setSpecsError(err.message || 'Couldn’t fetch specifications.')
      setSpecsState('error')
    }
  }

  async function saveNotes() {
    if (notes === (watch.notes || '')) return true
    setNotesStatus('saving')
    try {
      onWatchUpdated(await updateWatch({ id: watch.id, notes }))
      setNotesStatus('saved')
      return true
    } catch (err) {
      setNotesStatus('error')
      showToast(`Couldn’t save notes: ${err.message}`, 'error')
      return false
    }
  }

  const draftDirty = editing && JSON.stringify(draft) !== JSON.stringify(toDraft(watch))

  async function requestClose() {
    if (draftDirty) { setConfirmDiscard(true); return }
    if (!(await saveNotes())) return
    onClose()
  }

  function startEdit() {
    setDraft(toDraft(watch))
    setDraftErrors({})
    setEditing(true)
  }

  async function saveEdit(e) {
    e?.preventDefault()
    const errors = {}
    if (!draft.brand.trim()) errors.brand = 'Enter the brand.'
    if (!draft.model.trim()) errors.model = 'Enter the model.'
    setDraftErrors(errors)
    if (Object.keys(errors).length) {
      document.getElementById(`edit-${errors.brand ? 'brand' : 'model'}`)?.focus()
      return
    }
    setBusy('save')
    const specs = {
      ...Object.fromEntries(SPEC_FIELDS.map(([, k]) => [k, draft[k].trim() || '—'])),
      description: draft.description.trim(),
    }
    try {
      onWatchUpdated(await updateWatch({
        id: watch.id,
        brand: draft.brand.trim(), model: draft.model.trim(),
        ref: draft.ref.trim(), year: draft.year.trim(), dial: specs.dial === '—' ? '' : specs.dial,
        specs,
      }))
      setEditing(false)
      setSpecsState('loaded')
      showToast('Changes saved')
    } catch (err) {
      showToast(`Couldn’t save changes: ${err.message}`, 'error')
    }
    setBusy(null)
  }

  async function moveToCollection() {
    setBusy('move')
    try {
      onWatchUpdated(await updateWatch({ id: watch.id, notes, list: 'collection' }))
      showToast(`${watch.brand} ${watch.model} moved to your collection`)
      onClose()
    } catch (err) {
      showToast(`Couldn’t move the watch: ${err.message}`, 'error')
      setBusy(null)
    }
  }

  async function setImage(image) {
    const old = watch.image
    try {
      onWatchUpdated(await updateWatch({ id: watch.id, image }))
      if (old !== image) removePhoto(old)
      showToast(image ? 'Photo updated' : 'Photo removed')
    } catch (err) {
      showToast(`Couldn’t update the photo: ${err.message}`, 'error')
    }
  }

  async function savePhoto(file) {
    setBusy('photo')
    try {
      const path = await uploadPhoto(watch.id, await compressImage(file))
      await setImage(path)
    } catch (err) {
      showToast(`Upload failed: ${err.message}`, 'error')
    }
    setBusy(null)
  }

  function handleFileUpload(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) { showToast('That file isn’t an image. Choose a JPG, PNG or HEIC photo.', 'error'); return }
    savePhoto(file)
  }

  // A photo copied in another app or browser tab (long-press, Copy).
  async function pastePhoto() {
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find(t => t.startsWith('image/'))
        if (type) { await savePhoto(await item.getType(type)); return }
      }
      showToast('No photo copied yet. Long-press a photo on a website, tap Copy, then try again.', 'error')
    } catch {
      showToast('Couldn’t read the copied photo. Allow pasting when your browser asks, then try again.', 'error')
    }
  }

  const specs = watch.specs || {}
  const description = specs.description
  const showImage = imageSrc && imgFailed !== imageSrc
  const setD = (k, v) => {
    setDraft(d => ({ ...d, [k]: v }))
    if (draftErrors[k] && v.trim()) setDraftErrors(errs => ({ ...errs, [k]: undefined }))
  }

  return (
    <>
      <Dialog open onClose={requestClose} size="lg" hideHeader label={`${watch.brand} ${watch.model}`}>
        <div className="detail">
          <div className="detail-media">
            {showImage ? (
              <img key={imageSrc} src={imageSrc} alt={`${watch.brand} ${watch.model}`} onError={() => setImgFailed(imageSrc)} />
            ) : (
              <div className="placeholder" aria-hidden="true">
                <Watch size={56} strokeWidth={1} />
                <span className="placeholder-label">No photo yet</span>
              </div>
            )}
            {busy === 'photo' && (
              <div className="media-busy" role="status"><span className="spinner" aria-hidden="true" /> Uploading photo…</div>
            )}
            {!editing && (
              <PhotoMenu
                hasImage={Boolean(watch.image)}
                onUpload={handleFileUpload}
                onPaste={pastePhoto}
                onUrl={url => setImage(url)}
                onRemove={() => setImage('')}
              />
            )}
          </div>

          <div className="detail-info">
            <div className="detail-scroll">
              <div className="detail-top">
                <div className="eyebrow">{editing ? 'Editing' : watch.brand}</div>
                <button type="button" className="icon-btn" onClick={requestClose} aria-label="Close">
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              {!editing ? (
                <>
                  <h2 className="detail-title">{watch.model}</h2>
                  <div className="detail-meta">
                    <span className="pill pill-accent">{watch.list === 'wishlist' ? 'Wishlist' : 'In collection'}</span>
                    {watch.ref && <span className="pill">Ref. {watch.ref}</span>}
                    {watch.year && <span className="pill">{watch.year}</span>}
                  </div>
                  {description && specsState === 'loaded' && <p className="detail-desc">{description}</p>}

                  <div className="section-head">
                    <h3 className="section-title">Specifications</h3>
                    {specsState === 'loaded' && (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={fetchSpecs}>
                        <RefreshCw size={16} aria-hidden="true" /> Refresh with AI
                      </button>
                    )}
                  </div>

                  {specsState === 'loading' && (
                    <div role="status" aria-label="Fetching specifications">
                      <dl className="specs" aria-hidden="true">
                        {SPEC_FIELDS.slice(0, 6).map(([, k]) => (
                          <div className="spec" key={k}>
                            <div className="skeleton" style={{ height: 12, width: '45%' }} />
                            <div className="skeleton" style={{ height: 16, width: '70%', marginTop: 8 }} />
                          </div>
                        ))}
                      </dl>
                      <p className="helper" style={{ marginTop: 'var(--space-3)', display: 'flex', gap: 8, alignItems: 'center' }}>
                        <Sparkles size={16} aria-hidden="true" /> Looking up specifications…
                      </p>
                    </div>
                  )}

                  {specsState === 'error' && (
                    <div className="alert alert-error" role="alert">
                      <CircleAlert size={18} aria-hidden="true" />
                      <div>
                        {specsError}
                        <div className="button-row" style={{ marginTop: 'var(--space-3)' }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={fetchSpecs}>
                            <RefreshCw size={16} aria-hidden="true" /> Try again
                          </button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={startEdit}>
                            <Pencil size={16} aria-hidden="true" /> Enter manually
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {specsState === 'loaded' && (
                    <dl className="specs">
                      {SPEC_FIELDS.map(([label, key]) => (
                        <div className="spec" key={key}>
                          <dt>{label}</dt>
                          <dd className={known(specs[key]) ? undefined : 'unknown'}>{known(specs[key]) ? specs[key] : 'Unknown'}</dd>
                        </div>
                      ))}
                    </dl>
                  )}

                  <div className="section-head">
                    <label className="section-title" htmlFor="watch-notes">Personal notes</label>
                    <span className={`save-status${notesStatus === 'saved' ? ' saved' : ''}`} aria-live="polite">
                      {notesStatus === 'saving' && <><span className="spinner" aria-hidden="true" /> Saving…</>}
                      {notesStatus === 'saved' && <><Check size={16} aria-hidden="true" /> Saved</>}
                      {notesStatus === 'error' && 'Not saved'}
                    </span>
                  </div>
                  <textarea
                    id="watch-notes"
                    className="textarea"
                    placeholder="Purchase details, service history, the story behind it…"
                    value={notes}
                    onChange={e => { setNotes(e.target.value); if (notesStatus !== 'idle') setNotesStatus('idle') }}
                    onBlur={saveNotes}
                    aria-describedby="notes-help"
                  />
                  <p id="notes-help" className="helper" style={{ marginTop: 'var(--space-2)' }}>Notes save automatically.</p>
                </>
              ) : (
                <form id="edit-watch" onSubmit={saveEdit} noValidate>
                  <h2 className="detail-title">{draft.model || 'Untitled watch'}</h2>
                  <div className="edit-grid">
                    {DETAIL_FIELDS.map(([label, key]) => (
                      <div className="field" key={key}>
                        <label className="label" htmlFor={`edit-${key}`}>
                          {label}{(key === 'ref' || key === 'year') && <span className="optional"> (optional)</span>}
                        </label>
                        <input
                          id={`edit-${key}`} className="input" autoComplete="off"
                          inputMode={key === 'year' ? 'numeric' : undefined}
                          value={draft[key]} onChange={e => setD(key, e.target.value)}
                          aria-invalid={draftErrors[key] ? 'true' : undefined}
                          aria-describedby={draftErrors[key] ? `edit-${key}-err` : undefined}
                        />
                        {draftErrors[key] && <div id={`edit-${key}-err`} className="field-error"><CircleAlert size={16} aria-hidden="true" />{draftErrors[key]}</div>}
                      </div>
                    ))}
                    <div className="field span-2">
                      <label className="label" htmlFor="edit-description">Description <span className="optional">(optional)</span></label>
                      <textarea id="edit-description" className="textarea" style={{ minHeight: 96 }} value={draft.description} onChange={e => setD('description', e.target.value)} />
                    </div>
                  </div>

                  <div className="section-head"><h3 className="section-title">Specifications</h3></div>
                  <div className="edit-grid" style={{ marginTop: 0 }}>
                    {SPEC_FIELDS.map(([label, key]) => (
                      <div className="field" key={key}>
                        <label className="label" htmlFor={`edit-${key}`}>{label}</label>
                        <input id={`edit-${key}`} className="input" autoComplete="off" placeholder="Unknown" value={draft[key]} onChange={e => setD(key, e.target.value)} />
                      </div>
                    ))}
                  </div>
                </form>
              )}
            </div>

            <div className="detail-footer">
              {!editing ? (
                <>
                  <button key="remove" type="button" className="btn btn-danger-ghost" onClick={() => onDeleteRequest(watch.id)}>
                    <Trash2 size={18} aria-hidden="true" /> Remove
                  </button>
                  <span className="spacer" />
                  <button key="edit" type="button" className="btn btn-secondary" onClick={startEdit}>
                    <Pencil size={18} aria-hidden="true" /> Edit details
                  </button>
                  {watch.list === 'wishlist' && (
                    <button key="move" type="button" className="btn btn-primary" onClick={moveToCollection} disabled={busy === 'move'}>
                      {busy === 'move'
                        ? <><span className="spinner" aria-hidden="true" /> Moving…</>
                        : <>I bought it <ArrowRight size={18} aria-hidden="true" /></>}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <span className="spacer" />
                  <button key="cancel-edit" type="button" className="btn btn-ghost" onClick={() => setEditing(false)} disabled={busy === 'save'}>Cancel</button>
                  <button key="save-edit" type="submit" form="edit-watch" className="btn btn-primary" disabled={busy === 'save'}>
                    {busy === 'save' ? <><span className="spinner" aria-hidden="true" /> Saving…</> : <><Check size={18} aria-hidden="true" /> Save changes</>}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        size="sm"
        role="alertdialog"
        title="Discard your changes?"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmDiscard(false)} data-autofocus>Keep editing</button>
            <button type="button" className="btn btn-danger" onClick={() => { setConfirmDiscard(false); onClose() }}>Discard</button>
          </>
        }
      >
        <div className="dialog-body"><p className="dialog-text">The edits you made to this watch haven’t been saved.</p></div>
      </Dialog>
    </>
  )
}
