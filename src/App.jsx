import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { Hub } from 'aws-amplify/utils'
import { getCurrentUser, fetchUserAttributes, signOut } from 'aws-amplify/auth'
import './lib/amplify'
import { listWatches, deleteWatch } from './lib/db'
import { removePhoto } from './lib/photos'
import { useTheme } from './lib/theme'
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

// The list being viewed lives in the URL (#wishlist), so back/forward and reloads keep it.
const pageFromHash = () => (window.location.hash === '#wishlist' ? 'wishlist' : 'collection')

export default function App() {
  const [user, setUser] = useState(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [watches, setWatches] = useState([])
  const [loadState, setLoadState] = useState('idle') // 'idle' | 'loading' | 'ready' | 'error'
  const [currentPage, setCurrentPage] = useState(pageFromHash)
  const [toast, setToast] = useState({ msg: '', type: 'ok', visible: false })
  const [theme, setTheme] = useTheme()

  // Modal states
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [profileWatchId, setProfileWatchId] = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)

  const toastTimerRef = useRef(null)

  // Confirmations disappear quickly; errors stay long enough to read.
  const showToast = useCallback((msg, type = 'ok') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToast({ msg, type, visible: true })
    toastTimerRef.current = setTimeout(
      () => setToast(t => ({ ...t, visible: false })),
      type === 'error' ? 7000 : 3500
    )
  }, [])

  useEffect(() => () => clearTimeout(toastTimerRef.current), [])

  useEffect(() => {
    const onHash = () => setCurrentPage(pageFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const changePage = useCallback(page => {
    if (page === pageFromHash()) return
    window.location.hash = page === 'wishlist' ? 'wishlist' : ''
    if (page === 'collection') window.history.replaceState(null, '', window.location.pathname + window.location.search)
    setCurrentPage(page)
    window.scrollTo({ top: 0 })
  }, [])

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
        setLoadState('idle')
      }
    })
    return () => { active = false; stopListening() }
  }, [])

  const fetchWatches = useCallback(() => {
    listWatches()
      .then(list => { setWatches(list); setLoadState('ready') })
      .catch(e => { setLoadState('error'); showToast(`Couldn’t load your vault: ${e.message}`, 'error') })
  }, [showToast])

  const retryLoad = useCallback(() => {
    setLoadState('loading')
    fetchWatches()
  }, [fetchWatches])

  // Load watches whenever the logged-in user changes ('idle' renders as loading).
  useEffect(() => {
    if (user) fetchWatches()
  }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleSignOut = useCallback(async () => {
    setUser(null)
    setWatches([])
    setLoadState('idle')
    setProfileWatchId(null)
    try { await signOut() } catch { /* local state already cleared */ }
  }, [])

  const handleWatchAdded = useCallback((watch, targetList) => {
    setWatches(prev => [watch, ...prev])
    changePage(targetList)
    showToast(`${watch.brand} ${watch.model} added to your ${targetList}`)
  }, [changePage, showToast])

  const handleWatchUpdated = useCallback(updated => {
    setWatches(prev => prev.map(w => w.id === updated.id ? updated : w))
  }, [])

  const handleDeleteRequest = useCallback(id => setConfirmDeleteId(id), [])
  const openAddModal = useCallback(() => setAddModalOpen(true), [])
  const openSettings = useCallback(() => setSettingsOpen(true), [])

  const handleDeleteConfirm = useCallback(async () => {
    const id = confirmDeleteId
    if (!id) return
    const removed = watches.find(w => w.id === id)
    try {
      await deleteWatch(id)
    } catch (e) {
      showToast(`Couldn’t remove the watch: ${e.message}`, 'error')
      return
    }
    removePhoto(removed?.image)
    setConfirmDeleteId(null)
    setProfileWatchId(null)
    setWatches(prev => prev.filter(w => w.id !== id))
    showToast(removed ? `${removed.brand} ${removed.model} removed` : 'Watch removed')
  }, [confirmDeleteId, watches, showToast])

  const counts = useMemo(() => ({
    collection: watches.filter(w => w.list === 'collection').length,
    wishlist: watches.filter(w => w.list === 'wishlist').length,
  }), [watches])

  const confirmWatch = watches.find(w => w.id === confirmDeleteId)

  if (!authChecked) return null // session check is near-instant; avoids flashing the sign-in screen

  return (
    <>
      {!user && <AuthScreen />}

      {user && (
        <>
          {/* Focus without changing the URL hash, which picks the list. */}
          <a className="skip-link" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
          <Header
            user={user}
            currentPage={currentPage}
            counts={counts}
            onPageChange={changePage}
            onAddClick={openAddModal}
            onSettingsClick={openSettings}
            onSignOut={handleSignOut}
          />
          <main id="main" className="page" tabIndex={-1}>
            <Gallery
              watches={watches}
              loading={loadState === 'loading' || loadState === 'idle'}
              error={loadState === 'error'}
              onRetry={retryLoad}
              currentPage={currentPage}
              onWatchClick={setProfileWatchId}
              onAddClick={openAddModal}
            />
          </main>

          {addModalOpen && (
            <AddWatchModal
              open
              onClose={() => setAddModalOpen(false)}
              currentPage={currentPage}
              user={user}
              onWatchAdded={handleWatchAdded}
            />
          )}

          {profileWatchId && (
            <ProfileModal
              key={profileWatchId}
              watchId={profileWatchId}
              watches={watches}
              onClose={() => setProfileWatchId(null)}
              onDeleteRequest={handleDeleteRequest}
              onWatchUpdated={handleWatchUpdated}
              showToast={showToast}
            />
          )}

          <SettingsModal
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            user={user}
            watches={watches}
            setWatches={setWatches}
            showToast={showToast}
            theme={theme}
            onThemeChange={setTheme}
            onSignOut={handleSignOut}
          />

          <ConfirmModal
            open={!!confirmDeleteId}
            watchName={confirmWatch ? `${confirmWatch.brand} ${confirmWatch.model}` : ''}
            onCancel={() => setConfirmDeleteId(null)}
            onConfirm={handleDeleteConfirm}
          />
        </>
      )}

      <Toast msg={toast.msg} type={toast.type} visible={toast.visible} />
    </>
  )
}
