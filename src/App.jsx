import { useState, useEffect, useCallback, useRef } from 'react'
import { Hub } from 'aws-amplify/utils'
import { getCurrentUser, fetchUserAttributes, signOut } from 'aws-amplify/auth'
import './lib/amplify'
import { listWatches, deleteWatch } from './lib/db'
import { removePhoto } from './lib/photos'
import AuthScreen from './components/AuthScreen'
import Header from './components/Header'
import Gallery from './components/Gallery'
import AddWatchModal from './components/AddWatchModal'
import ProfileModal from './components/ProfileModal'
import SettingsModal from './components/SettingsModal'
import ConfirmModal from './components/ConfirmModal'
import Toast from './components/Toast'

// Returns { id, email } for the signed-in user, or null.
async function loadCurrentUser() {
  try {
    const { userId, signInDetails } = await getCurrentUser()
    let email = signInDetails?.loginId || ''
    try { email = (await fetchUserAttributes()).email || email } catch { /* keep loginId */ }
    return { id: userId, email }
  } catch {
    return null
  }
}

export default function App() {
  const [user, setUser] = useState(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [watches, setWatches] = useState([])
  const [currentPage, setCurrentPage] = useState('collection')
  const [toast, setToast] = useState({ msg: '', type: 'ok', visible: false })

  // Modal states
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [profileWatchId, setProfileWatchId] = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)

  const toastTimerRef = useRef(null)

  const showToast = useCallback((msg, type = 'ok') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToast({ msg, type, visible: true })
    toastTimerRef.current = setTimeout(
      () => setToast(t => ({ ...t, visible: false })),
      3000
    )
  }, [])

  useEffect(() => () => clearTimeout(toastTimerRef.current), [])

  // Restore any saved session on load, then follow sign-in / sign-out events.
  useEffect(() => {
    let active = true
    loadCurrentUser().then(u => {
      if (!active) return
      setUser(u)
      setAuthChecked(true)
    })
    const stopListening = Hub.listen('auth', ({ payload }) => {
      if (payload.event === 'signedIn') {
        loadCurrentUser().then(u => { if (active) setUser(u) })
      }
      if (payload.event === 'signedOut' || payload.event === 'tokenRefresh_failure') {
        setUser(null)
        setWatches([])
      }
    })
    return () => { active = false; stopListening() }
  }, [])

  // Load watches whenever the logged-in user changes.
  useEffect(() => {
    if (!user) return
    listWatches()
      .then(setWatches)
      .catch(e => showToast('Could not load your vault: ' + e.message, 'error'))
  }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard shortcut: Escape closes all modals
  useEffect(() => {
    const onKey = e => {
      if (e.key !== 'Escape') return
      setAddModalOpen(false)
      setProfileWatchId(null)
      setConfirmDeleteId(null)
      setSettingsOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const handleSignOut = async () => {
    setUser(null)
    setWatches([])
    localStorage.removeItem('gemini_api_key') // left over from the Supabase version
    try { await signOut() } catch { /* local state already cleared */ }
  }

  const handleWatchAdded = useCallback((watch, targetList) => {
    setWatches(prev => [watch, ...prev])
    if (targetList !== currentPage) setCurrentPage(targetList)
  }, [currentPage])

  const handleWatchUpdated = useCallback(updated => {
    setWatches(prev => prev.map(w => w.id === updated.id ? updated : w))
  }, [])

  const handleDeleteRequest = useCallback(id => {
    setConfirmDeleteId(id)
  }, [])

  const openAddModal = useCallback(() => setAddModalOpen(true), [])

  const handleDeleteConfirm = useCallback(async () => {
    const id = confirmDeleteId
    if (!id) return
    const removed = watches.find(w => w.id === id)
    try {
      await deleteWatch(id)
    } catch (e) {
      showToast('Delete failed: ' + e.message, 'error')
      return
    }
    removePhoto(removed?.image)
    setWatches(prev => prev.filter(w => w.id !== id))
    setConfirmDeleteId(null)
    if (profileWatchId === id) setProfileWatchId(null)
    showToast('Removed from vault')
  }, [confirmDeleteId, watches, profileWatchId, showToast])

  const confirmWatch = watches.find(w => w.id === confirmDeleteId)
  const watchCount = watches.filter(w => w.list === currentPage).length

  return (
    <>
      {authChecked && !user && <AuthScreen />}

      {user && (
        <>
          <Header
            user={user}
            currentPage={currentPage}
            watchCount={watchCount}
            onPageChange={setCurrentPage}
            onAddClick={openAddModal}
            onSettingsClick={() => setSettingsOpen(true)}
            onSignOut={handleSignOut}
          />
          <main>
            <Gallery
              watches={watches}
              currentPage={currentPage}
              onWatchClick={setProfileWatchId}
              onDeleteClick={handleDeleteRequest}
              onAddClick={openAddModal}
            />
          </main>
        </>
      )}

      <AddWatchModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        currentPage={currentPage}
        user={user}
        onWatchAdded={handleWatchAdded}
      />

      <ProfileModal
        watchId={profileWatchId}
        watches={watches}
        onClose={() => setProfileWatchId(null)}
        onDeleteRequest={handleDeleteRequest}
        onWatchUpdated={handleWatchUpdated}
        showToast={showToast}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        user={user}
        watches={watches}
        setWatches={setWatches}
        showToast={showToast}
      />

      <ConfirmModal
        open={!!confirmDeleteId}
        watchName={confirmWatch ? `${confirmWatch.brand} ${confirmWatch.model}` : ''}
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={handleDeleteConfirm}
      />

      <Toast msg={toast.msg} type={toast.type} visible={toast.visible} />
    </>
  )
}
