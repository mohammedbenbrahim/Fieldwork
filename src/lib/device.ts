import { supabase } from './supabase'

const ownerKey = 'fieldwork-owner'
const privateKeys = ['fieldwork-v1', 'fieldwork-sync-v1', 'fieldwork-focus-timer', 'fieldwork-navigation']
let active = true
let owner = ''
let prefix = ''

export function deviceKey(key: string) { return prefix + key }
export function canWrite() {
  if (!active) return false
  return prefix ? true : (localStorage.getItem(ownerKey) ?? '') === owner
}

function reset(clear: boolean) {
  if (!active) return
  active = false
  document.getElementById('root')?.replaceChildren()
  try {
    if (clear) {
      for (const key of privateKeys) localStorage.removeItem(deviceKey(key))
      if (localStorage.getItem(ownerKey) === owner) localStorage.removeItem(ownerKey)
    }
  } finally {
    location.replace(location.pathname)
  }
}

// Gate account snapshots on local Auth initialization, before mounting any UI.
// A missing session never exposes the last account's offline data.
export function startDevice(mount: () => void) {
  let stored = ''
  try {
    stored = localStorage.getItem(ownerKey) ?? ''
    if (!stored) {
      const code = JSON.parse(localStorage.getItem('fieldwork-sync-v1') ?? 'null')?.code
      if (typeof code === 'string' && code.startsWith('account:')) stored = code.slice(8)
    }
  } catch { /* useDatabase reports storage errors */ }
  let mounted = false
  function enter(id: string) {
    owner = id
    prefix = stored && stored !== id ? 'fieldwork-isolated-' + id + ':' : ''
    try {
      if (id && !prefix) localStorage.setItem(ownerKey, id)
    } catch { /* useDatabase reports storage errors */ }
    mounted = true
    mount()
  }
  if (!supabase) return enter('')
  window.addEventListener('storage', event => {
    if (event.key === ownerKey && event.newValue !== owner) reset(false)
    if (owner && event.key === deviceKey('fieldwork-v1') && event.newValue === null) reset(false)
  })
  window.addEventListener('pageshow', event => {
    if (event.persisted) location.reload()
  })
  supabase.auth.onAuthStateChange((event, session) => {
    if (!active) return
    const id = session?.user.id ?? ''
    if (event === 'SIGNED_OUT' && owner) return reset(true)
    if (!mounted) return enter(id)
    if (id === owner) return
    if (owner || prefix) return reset(false)
    owner = id
    try { localStorage.setItem(ownerKey, id) } catch { /* memory-only session */ }
  })
}
