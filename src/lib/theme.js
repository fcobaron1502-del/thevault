import { useEffect, useState } from 'react'

const KEY = 'vault-theme' // 'system' | 'light' | 'dark'
const media = () => window.matchMedia('(prefers-color-scheme: dark)')

function readPreference() {
  try { return localStorage.getItem(KEY) || 'system' } catch { return 'system' }
}

function apply(pref) {
  const dark = pref === 'dark' || (pref === 'system' && media().matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
}

// Theme preference, persisted, following the OS setting when set to 'system'.
export function useTheme() {
  const [preference, setPreference] = useState(readPreference)

  useEffect(() => {
    apply(preference)
    try { localStorage.setItem(KEY, preference) } catch { /* private mode */ }
    if (preference !== 'system') return
    const mq = media()
    const onChange = () => apply('system')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [preference])

  return [preference, setPreference]
}
