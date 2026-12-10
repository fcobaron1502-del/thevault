import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import Dialog from './ui/Dialog'

export default function ConfirmModal({ open, watchName, onCancel, onConfirm }) {
  const [loading, setLoading] = useState(false)

  async function handleConfirm() {
    setLoading(true)
    await onConfirm()
    setLoading(false)
  }

  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onCancel}
      size="sm"
      role="alertdialog"
      title="Remove this watch?"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={loading} data-autofocus>Cancel</button>
          <button type="button" className="btn btn-danger" onClick={handleConfirm} disabled={loading}>
            {loading
              ? <><span className="spinner" aria-hidden="true" /> Removing…</>
              : <><Trash2 size={18} aria-hidden="true" /> Remove</>}
          </button>
        </>
      }
    >
      <div className="dialog-body">
        <p className="dialog-text">
          <strong>{watchName}</strong> will be permanently removed from your vault, along with its photo and notes.
          This can’t be undone.
        </p>
      </div>
    </Dialog>
  )
}
