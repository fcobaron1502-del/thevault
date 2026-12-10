import { useState } from 'react'
import { Sun, Moon, Monitor, Download, Upload, CircleAlert, CircleCheck, LogOut } from 'lucide-react'
import Dialog from './ui/Dialog'
import { listWatches, upsertWatch } from '../lib/db'
import { uploadPhoto } from '../lib/photos'
import { genId } from '../utils/imageUtils'

const THEMES = [
  { id: 'system', label: 'System', Icon: Monitor },
  { id: 'light',  label: 'Light',  Icon: Sun },
  { id: 'dark',   label: 'Dark',   Icon: Moon },
]

export default function SettingsModal({ open, onClose, user, watches, setWatches, showToast, theme, onThemeChange, onSignOut }) {
  const [importStatus, setImportStatus] = useState(null) // { msg, type: 'progress' | 'ok' | 'error' }
  const importing = importStatus?.type === 'progress'

  function exportWatches() {
    if (!watches.length) { showToast('There are no watches to export yet', 'error'); return }
    const blob = new Blob([JSON.stringify(watches, null, 2)], { type: 'application/json' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url
    a.download = `vault-watches-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    showToast(`Exported ${watches.length} watch${watches.length !== 1 ? 'es' : ''}`)
  }

  // Also imports exports from the Supabase version: inline data-URI photos are
  // uploaded to S3 on the way in.
  async function importWatches(e) {
    const input = e.target
    const file  = input.files?.[0]
    input.value = '' // let the same file be picked again
    if (!file || importing || !user) return
    setImportStatus({ msg: 'Reading file…', type: 'progress' })

    let data
    try { data = JSON.parse(await file.text()) }
    catch { setImportStatus({ msg: 'That file isn’t a Vault export. Choose a .json file exported from The Vault.', type: 'error' }); return }

    if (!Array.isArray(data) || !data.length) {
      setImportStatus({ msg: 'No watches were found in that file.', type: 'error' }); return
    }

    let imported = 0
    const failed = []
    for (const [i, w] of data.entries()) {
      setImportStatus({ msg: `Importing ${i + 1} of ${data.length}…`, type: 'progress' })
      const row = {
        id:    w.id    || genId(),
        brand: w.brand || 'Unknown',
        model: w.model || 'Unknown',
        ref:   w.ref   || '',
        year:  w.year  || '',
        dial:  w.dial  || '',
        list:  w.list === 'wishlist' ? 'wishlist' : 'collection',
        image: w.image || '',
        notes: w.notes || '',
        specs: w.specs || null,
        ts:    Number(w.ts) || Date.now(),
      }
      try {
        if (row.image.startsWith('data:')) row.image = await uploadPhoto(row.id, row.image)
        await upsertWatch(row)
        imported++
      } catch (err) {
        failed.push(`${row.brand} ${row.model} (${err.message})`)
      }
    }

    try { setWatches(await listWatches()) } catch { /* the list refreshes on next sign-in */ }

    if (failed.length) {
      setImportStatus({ msg: `Imported ${imported} of ${data.length}. These failed: ${failed.join('; ')}`, type: 'error' })
      return
    }
    setImportStatus({ msg: `Imported ${imported} watch${imported !== 1 ? 'es' : ''}.`, type: 'ok' })
  }

  return (
    <Dialog
      open={open}
      onClose={importing ? undefined : onClose}
      size="md"
      eyebrow="Preferences"
      title="Settings"
      footer={<button type="button" className="btn btn-primary" onClick={onClose} disabled={importing}>Done</button>}
    >
      <div className="dialog-body">
        <section className="settings-section" aria-labelledby="set-appearance">
          <h3 id="set-appearance">Appearance</h3>
          <p>Follow your device, or keep The Vault light or dark.</p>
          <div className="segmented segmented-full" role="radiogroup" aria-labelledby="set-appearance">
            {THEMES.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                role="radio"
                className="segmented-option"
                aria-checked={theme === id}
                onClick={() => onThemeChange(id)}
              >
                <Icon size={16} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
        </section>

        <section className="settings-section" aria-labelledby="set-data">
          <h3 id="set-data">Backup and import</h3>
          <p>Download your watches as a JSON file, or restore from one. Exports from the old version of The Vault work too.</p>
          <div className="button-row">
            <button type="button" className="btn btn-secondary" onClick={exportWatches} disabled={importing}>
              <Download size={18} aria-hidden="true" /> Export
            </button>
            <label className={`btn btn-secondary file-btn${importing ? ' is-disabled' : ''}`} aria-disabled={importing || undefined}>
              {importing ? <span className="spinner" aria-hidden="true" /> : <Upload size={18} aria-hidden="true" />}
              {importing ? 'Importing…' : 'Import'}
              <input type="file" accept=".json,application/json" onChange={importWatches} disabled={importing} aria-label="Import from a JSON file" />
            </label>
          </div>
          {importStatus && (
            <div
              className={`alert ${importStatus.type === 'error' ? 'alert-error' : 'alert-info'}`}
              role={importStatus.type === 'error' ? 'alert' : 'status'}
              style={{ marginTop: 'var(--space-4)', marginBottom: 0 }}
            >
              {importStatus.type === 'error' && <CircleAlert size={18} aria-hidden="true" />}
              {importStatus.type === 'ok' && <CircleCheck size={18} aria-hidden="true" />}
              {importStatus.type === 'progress' && <span className="spinner" aria-hidden="true" style={{ marginTop: 2 }} />}
              <span style={{ overflowWrap: 'anywhere' }}>{importStatus.msg}</span>
            </div>
          )}
        </section>

        <section className="settings-section" aria-labelledby="set-account">
          <h3 id="set-account">Account</h3>
          <p>Signed in as <strong style={{ color: 'var(--text)', overflowWrap: 'anywhere' }}>{user?.email}</strong></p>
          <button type="button" className="btn btn-danger-ghost" onClick={() => { onClose(); onSignOut() }} disabled={importing}>
            <LogOut size={18} aria-hidden="true" /> Sign out
          </button>
        </section>
      </div>
    </Dialog>
  )
}
