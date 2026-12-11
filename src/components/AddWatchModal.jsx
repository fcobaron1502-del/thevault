import { useState, useRef } from 'react'
import { Sparkles, ArrowLeft, CircleAlert, PenLine, Search, Plus } from 'lucide-react'
import Dialog from './ui/Dialog'
import { searchWatchDataGrounded, normalizeSpecs } from '../lib/gemini'
import { genId } from '../utils/imageUtils'
import { createWatch } from '../lib/db'

const PREVIEW_SPECS = [
  ['Case', 'case_diameter'],
  ['Movement', 'movement'],
  ['Material', 'case_material'],
  ['Water resistance', 'water_resistance'],
]
const LIST_LABEL = { collection: 'Collection', wishlist: 'Wishlist' }
const EMPTY_MANUAL = { brand: '', model: '', ref: '', year: '' }

function ListPicker({ value, onChange }) {
  return (
    <div className="field">
      <span className="label" id="add-to-label">Add to</span>
      <div className="segmented segmented-full" role="radiogroup" aria-labelledby="add-to-label">
        {Object.entries(LIST_LABEL).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="radio"
            className="segmented-option"
            aria-checked={value === id}
            onClick={() => onChange(id)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

// Mounted fresh each time the dialog opens (see App), so state starts clean.
export default function AddWatchModal({ open, onClose, currentPage, user, onWatchAdded }) {
  const [mode, setMode]           = useState('search') // 'search' | 'preview' | 'manual'
  const [list, setList]           = useState(currentPage)
  const [query, setQuery]         = useState('')
  const [queryError, setQueryError] = useState('')
  const [searchError, setSearchError] = useState('')
  const [found, setFound]         = useState(null)
  const [manual, setManual]       = useState(EMPTY_MANUAL)
  const [manualErrors, setManualErrors] = useState({})
  const [busy, setBusy]           = useState(false)
  const [saveError, setSaveError] = useState('')
  const queryRef = useRef(null)
  const brandRef = useRef(null)

  async function search(e) {
    e?.preventDefault()
    if (busy) return
    if (!query.trim()) { setQueryError('Enter a brand and model, for example “Omega Speedmaster”.'); queryRef.current?.focus(); return }
    setQueryError(''); setSearchError('')
    setBusy(true)
    try {
      setFound(await searchWatchDataGrounded(query.trim()))
      setMode('preview')
    } catch (err) {
      setSearchError(err.message || 'Search failed.')
    }
    setBusy(false)
  }

  function switchToManual() {
    const [brand = '', ...rest] = query.trim().split(/\s+/)
    setManual({ ...EMPTY_MANUAL, brand, model: rest.join(' ') })
    setManualErrors({})
    setSaveError('')
    setMode('manual')
    setTimeout(() => brandRef.current?.focus(), 0)
  }

  async function save(watchFields) {
    if (busy) return
    if (!user) { setSaveError('You’ve been signed out. Refresh the page and sign in again.'); return }
    setBusy(true); setSaveError('')
    try {
      const saved = await createWatch({
        id: genId(), list, image: '', notes: '', ts: Date.now(), ...watchFields,
      })
      onWatchAdded(saved, list)
      onClose()
    } catch (err) {
      setSaveError(`Couldn’t save the watch: ${err.message}`)
      setBusy(false)
    }
  }

  function addFound() {
    const d = found
    save({
      brand: d.brand || 'Unknown', model: d.model || query.trim(),
      ref: d.ref || '', year: d.year || '', dial: d.dial || '',
      specs: normalizeSpecs(d),
    })
  }

  function addManual(e) {
    e.preventDefault()
    const errors = {}
    if (!manual.brand.trim()) errors.brand = 'Enter the brand.'
    if (!manual.model.trim()) errors.model = 'Enter the model.'
    setManualErrors(errors)
    if (Object.keys(errors).length) {
      document.getElementById(errors.brand ? 'manual-brand' : 'manual-model')?.focus()
      return
    }
    save({
      brand: manual.brand.trim(), model: manual.model.trim(),
      ref: manual.ref.trim(), year: manual.year.trim(), dial: '',
      specs: normalizeSpecs({}),
    })
  }

  const backToSearch = () => { setMode('search'); setSaveError('') }

  const setField = (k, v) => {
    setManual(m => ({ ...m, [k]: v }))
    if (manualErrors[k] && v.trim()) setManualErrors(errs => ({ ...errs, [k]: undefined }))
  }

  let title = 'Add a watch'
  if (mode === 'preview') title = 'Is this the one?'
  if (mode === 'manual') title = 'Enter the details'

  let footer
  if (mode === 'search') {
    footer = (
      <>
        <button key="cancel" type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button key="find" type="submit" form="add-search" className="btn btn-primary" disabled={busy}>
          {busy ? <><span className="spinner" aria-hidden="true" /> Searching…</> : <><Search size={18} aria-hidden="true" /> Find watch</>}
        </button>
      </>
    )
  } else if (mode === 'preview') {
    footer = (
      <>
        <button key="back" type="button" className="btn btn-ghost" onClick={backToSearch} disabled={busy}>
          <ArrowLeft size={18} aria-hidden="true" /> Search again
        </button>
        <span className="spacer" />
        <button key="add-found" type="button" className="btn btn-primary" onClick={addFound} disabled={busy} data-autofocus>
          {busy ? <><span className="spinner" aria-hidden="true" /> Saving…</> : <><Plus size={18} aria-hidden="true" /> Add to {LIST_LABEL[list]}</>}
        </button>
      </>
    )
  } else {
    footer = (
      <>
        <button key="back" type="button" className="btn btn-ghost" onClick={backToSearch} disabled={busy}>
          <ArrowLeft size={18} aria-hidden="true" /> Back
        </button>
        <span className="spacer" />
        <button key="add-manual" type="submit" form="add-manual" className="btn btn-primary" disabled={busy}>
          {busy ? <><span className="spinner" aria-hidden="true" /> Saving…</> : <><Plus size={18} aria-hidden="true" /> Add to {LIST_LABEL[list]}</>}
        </button>
      </>
    )
  }

  return (
    <Dialog open={open} onClose={onClose} onBack={mode === 'search' || busy ? undefined : backToSearch} size="md" eyebrow="New watch" title={title} footer={footer} initialFocusRef={queryRef}>
      <div className="dialog-body">
        {saveError && (
          <div className="alert alert-error" role="alert"><CircleAlert size={18} aria-hidden="true" />{saveError}</div>
        )}

        {mode === 'search' && (
          <form id="add-search" onSubmit={search} noValidate>
            <div className="field">
              <label className="label" htmlFor="add-query">Watch name</label>
              <input
                ref={queryRef}
                id="add-query"
                className="input"
                placeholder="e.g. Rolex Submariner 124060"
                autoComplete="off"
                value={query}
                onChange={e => { setQuery(e.target.value); setQueryError(''); setSearchError('') }}
                aria-invalid={queryError ? 'true' : undefined}
                aria-describedby="add-query-help"
                readOnly={busy}
              />
              {queryError
                ? <div id="add-query-help" className="field-error" role="alert"><CircleAlert size={16} aria-hidden="true" />{queryError}</div>
                : <div id="add-query-help" className="helper">Brand and model are enough. Add the reference number for an exact match.</div>}
            </div>

            <div className="field">
              <ListPicker value={list} onChange={setList} />
            </div>

            {busy && (
              <div className="alert alert-info" role="status" style={{ marginTop: 'var(--space-5)', marginBottom: 0 }}>
                <Sparkles size={18} aria-hidden="true" />
                Searching the web for specifications. This usually takes 5 to 15 seconds.
              </div>
            )}

            {searchError && (
              <div className="alert alert-error" role="alert" style={{ marginTop: 'var(--space-5)', marginBottom: 0 }}>
                <CircleAlert size={18} aria-hidden="true" />
                <div>
                  {searchError}
                  <div style={{ marginTop: 'var(--space-2)' }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={switchToManual}>
                      Enter details manually instead
                    </button>
                  </div>
                </div>
              </div>
            )}

            {!searchError && (
              <div className="mode-switch">
                <button type="button" className="btn-link" onClick={switchToManual} disabled={busy}>
                  <PenLine size={16} aria-hidden="true" /> Enter details manually
                </button>
              </div>
            )}
          </form>
        )}

        {mode === 'preview' && found && (
          <>
            <div className="result">
              <div className="eyebrow">{found.brand}</div>
              <div className="result-title">{found.model || query}</div>
              <div className="detail-meta">
                {found.ref && found.ref !== '—' && <span className="pill">Ref. {found.ref}</span>}
                {found.year && found.year !== '—' && <span className="pill">{found.year}</span>}
                {found.dial && found.dial !== '—' && <span className="pill">{found.dial} dial</span>}
              </div>
              <dl className="specs">
                {PREVIEW_SPECS.map(([label, key]) => (
                  <div className="spec" key={key}>
                    <dt>{label}</dt>
                    <dd className={!found[key] || found[key] === '—' ? 'unknown' : undefined}>{found[key] && found[key] !== '—' ? found[key] : 'Unknown'}</dd>
                  </div>
                ))}
              </dl>
              {found.description && <p className="detail-desc">{found.description}</p>}
            </div>
            <div className="field" style={{ marginTop: 'var(--space-5)' }}>
              <ListPicker value={list} onChange={setList} />
            </div>
            <p className="helper" style={{ marginTop: 'var(--space-4)' }}>
              Something not right? You can edit every detail after adding it.
            </p>
          </>
        )}

        {mode === 'manual' && (
          <form id="add-manual" onSubmit={addManual} noValidate>
            <div className="edit-grid" style={{ marginTop: 0 }}>
              <div className="field">
                <label className="label" htmlFor="manual-brand">Brand</label>
                <input
                  ref={brandRef} id="manual-brand" className="input" autoComplete="off"
                  value={manual.brand} onChange={e => setField('brand', e.target.value)}
                  aria-invalid={manualErrors.brand ? 'true' : undefined}
                  aria-describedby={manualErrors.brand ? 'manual-brand-err' : undefined}
                />
                {manualErrors.brand && <div id="manual-brand-err" className="field-error"><CircleAlert size={16} aria-hidden="true" />{manualErrors.brand}</div>}
              </div>
              <div className="field">
                <label className="label" htmlFor="manual-model">Model</label>
                <input
                  id="manual-model" className="input" autoComplete="off"
                  value={manual.model} onChange={e => setField('model', e.target.value)}
                  aria-invalid={manualErrors.model ? 'true' : undefined}
                  aria-describedby={manualErrors.model ? 'manual-model-err' : undefined}
                />
                {manualErrors.model && <div id="manual-model-err" className="field-error"><CircleAlert size={16} aria-hidden="true" />{manualErrors.model}</div>}
              </div>
              <div className="field">
                <label className="label" htmlFor="manual-ref">Reference <span className="optional">(optional)</span></label>
                <input id="manual-ref" className="input" autoComplete="off" value={manual.ref} onChange={e => setField('ref', e.target.value)} />
              </div>
              <div className="field">
                <label className="label" htmlFor="manual-year">Year <span className="optional">(optional)</span></label>
                <input id="manual-year" className="input" inputMode="numeric" autoComplete="off" value={manual.year} onChange={e => setField('year', e.target.value)} />
              </div>
            </div>
            <div className="field" style={{ marginTop: 'var(--space-5)' }}>
              <ListPicker value={list} onChange={setList} />
            </div>
            <p className="helper" style={{ marginTop: 'var(--space-4)' }}>
              You can fill in specifications later, or fetch them with AI from the watch’s page.
            </p>
          </form>
        )}
      </div>
    </Dialog>
  )
}
