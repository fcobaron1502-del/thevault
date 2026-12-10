import { useState } from 'react'
import { listWatches, upsertWatch } from '../lib/db'
import { uploadPhoto } from '../lib/photos'
import { genId } from '../utils/imageUtils'

export default function SettingsModal({ open, onClose, user, watches, setWatches, showToast }) {
  const [importStatus, setImportStatus] = useState(null)
  const [importing, setImporting]       = useState(false)

  function exportWatches() {
    if (!watches.length) { showToast('No watches to export', 'error'); return }
    const blob = new Blob([JSON.stringify(watches, null, 2)], { type: 'application/json' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url
    a.download = `vault-watches-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Also imports exports from the Supabase version: inline data-URI photos are
  // uploaded to S3 on the way in.
  async function importWatches(e) {
    const input = e.target
    const file  = input.files?.[0]
    input.value = '' // let the same file be picked again
    if (!file || importing || !user) return
    setImportStatus({ msg: 'Reading file…', type: 'neutral' })

    let data
    try { data = JSON.parse(await file.text()) }
    catch { setImportStatus({ msg: '❌ Invalid file — must be a .json export from The Vault.', type: 'error' }); return }

    if (!Array.isArray(data) || !data.length) {
      setImportStatus({ msg: '❌ No watches found in file.', type: 'error' }); return
    }

    setImporting(true)
    let imported = 0
    const failed = []
    for (const [i, w] of data.entries()) {
      setImportStatus({ msg: `Importing ${i + 1} of ${data.length}…`, type: 'neutral' })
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
        failed.push(`${row.brand} ${row.model}: ${err.message}`)
      }
    }

    try { setWatches(await listWatches()) } catch { /* the list refreshes on next sign-in */ }
    setImporting(false)

    if (failed.length) {
      setImportStatus({
        msg: `Imported ${imported} of ${data.length}. Failed: ${failed.join(' · ')}`,
        type: 'error',
      })
      return
    }
    setImportStatus({ msg: `✓ Imported ${imported} watch${imported !== 1 ? 'es' : ''}.`, type: 'ok' })
    setTimeout(onClose, 1500)
  }

  return (
    <div className={`modal-backdrop${open ? ' open' : ''}`} onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal-add" style={{ maxWidth: '480px' }} role="dialog" aria-modal="true" aria-label="Settings">
        <div className="modal-header">
          <div>
            <div className="modal-subtitle">Configuration</div>
            <div className="modal-title" style={{ fontSize: '22px' }}>Settings</div>
          </div>
          <button className="close-btn" onClick={onClose}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div className="modal-body">
          <div style={{ fontFamily:"'Cinzel',serif", fontSize:'9px', letterSpacing:'.4em', color:'var(--gold)', textTransform:'uppercase', marginBottom:'14px' }}>
            Data Migration
          </div>
          <div style={{ fontSize:'12px', color:'var(--text-dim)', lineHeight:'1.7', marginBottom:'14px' }}>
            Export your watches to a JSON file, or import from a previous export
            (including one from the old Supabase version of The Vault).
          </div>

          <div style={{ display:'flex', gap:'8px' }}>
            <button className="btn-secondary" style={{ flex:1 }} onClick={exportWatches}>⬇ Export</button>
            <label className="btn-secondary" style={{ flex:1, textAlign:'center', cursor: importing ? 'wait' : 'pointer', position:'relative', overflow:'hidden' }}>
              {importing ? 'Importing…' : '⬆ Import'}
              <input type="file" accept=".json" onChange={importWatches} disabled={importing} style={{ position:'absolute', inset:0, opacity:0, cursor:'pointer', fontSize:0 }} />
            </label>
          </div>

          {importStatus && (
            <div className={`auth-status status-${importStatus.type}`} style={{ marginTop:'10px', display:'block' }}>
              {importStatus.msg}
            </div>
          )}

          <div className="modal-footer" style={{ marginTop: '16px' }}>
            <button className="btn-submit" style={{ flex:1, justifyContent:'center' }} onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    </div>
  )
}
