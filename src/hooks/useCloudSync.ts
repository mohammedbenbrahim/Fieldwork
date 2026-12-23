import { canWrite, deviceKey } from '../lib/device'
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { accountCode, cloudConfigured, createCode, fingerprint, isAccountCode, supabase, syncWorkspace, validCode, type Snapshot } from '../lib/supabase'
import type { Database } from '../types'
import { saveLocalDatabase } from './useDatabase'
import * as Sentry from '@sentry/react'

interface Pairing { code: string; revision: string; baseline: string }
const storageKey = 'fieldwork-sync-v1'
const retryKey = 'fieldwork-sync-retry-v1'
type RetryEntry = { queuedAt: string; database: Database }
function enqueueRetry(database: Database) { try { localStorage.setItem(retryKey, JSON.stringify({ queuedAt: new Date().toISOString(), database })) } catch { /* local storage failure is handled by the normal sync status */ } }

function readPairing(): Pairing | null {
  try {
    const saved = JSON.parse(localStorage.getItem(deviceKey(storageKey)) ?? 'null')
    return saved && typeof saved.code === 'string' && (validCode(saved.code) || isAccountCode(saved.code)) &&
      typeof saved.revision === 'string' && typeof saved.baseline === 'string' ? saved : null
  } catch {
    return null
  }
}

// JSONB may reorder object keys, so compare canonical data when checking a retried write.
function canonicalSnapshot(database: Database) {
  return JSON.stringify(database, (_key, value: unknown) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
      : value)
}

export function useCloudSync(database: Database, setDatabase: Dispatch<SetStateAction<Database>>, canSync: boolean) {
  const [storedPairing] = useState(readPairing)
  const pairing = useRef(storedPairing)
  const latest = useRef(database)
  latest.current = database
  const allowed = useRef(canSync)
  allowed.current = canSync
  const [code, setCode] = useState(pairing.current?.code ?? '')
  const [busy, setBusy] = useState(false)
  const [updating, setUpdating] = useState(false)
  const running = useRef(false)
  const retryQueued = useRef(false)
  const retry = useRef<() => void>(() => {})
  const acknowledged = useRef<Database | null>(null)
  const [message, setMessage] = useState('')
  const [conflict, setConflict] = useState<Snapshot | null>(null)
  const pendingConflict = useRef<Snapshot | null>(null)
  const [synced, setSynced] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const [signedInAccount, setSignedInAccount] = useState('')
  const cloudUser = useRef<string>('')
  const hydrated = useRef(false)
  const remoteUpdatedAt = useRef(0)
  useEffect(() => {
    const load = async (userId: string) => {
      if (!supabase) return
      cloudUser.current = userId; hydrated.current = false; setSignedInAccount(accountCode(userId)); setUpdating(true)
      try {
        const { data, error } = await supabase.from('user_workspaces').select('data,updated_at').eq('user_id', userId).maybeSingle()
        if (error) throw error
        if (data?.data) { const remote = data.data as Database; const remoteStamp = data.updated_at ? new Date(data.updated_at).getTime() : 0; const localStamp = latest.current.lastModified ? new Date(latest.current.lastModified).getTime() : 0; remoteUpdatedAt.current = remoteStamp; if (remoteStamp >= localStamp || !latest.current.tasks.length) { saveLocalDatabase(remote); latest.current = remote; acknowledged.current = remote; setDatabase(remote) } else { await supabase.from('user_workspaces').upsert({ user_id: userId, data: latest.current, updated_at: new Date().toISOString() }); acknowledged.current = latest.current } }
        else await supabase.from('user_workspaces').upsert({ user_id: userId, data: latest.current, updated_at: new Date().toISOString() })
        hydrated.current = true; setSynced(true)
      } catch { setMessage('Cloud workspace could not be loaded. Local data is safe.') } finally { setUpdating(false) }
    }
    void supabase?.auth.getSession().then(({ data }) => { if (data.session) void load(data.session.user.id) }).catch(error => { console.warn('Unable to restore cloud session; staying local.', error); Sentry.captureException(error); setMessage('Cloud session unavailable. Local changes are safe.') })
    const listener = supabase?.auth.onAuthStateChange((_event, session) => { if (session) void load(session.user.id); else { cloudUser.current = ''; hydrated.current = false; setSignedInAccount(''); setSynced(false) } })
    return () => listener?.data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!supabase || !signedInAccount) return
    const client = supabase
    const userId = signedInAccount.slice('account:'.length)
    const refresh = async () => {
      const { data } = await client.from('user_workspaces').select('data,updated_at').eq('user_id', userId).maybeSingle()
      const stamp = data?.updated_at ? new Date(data.updated_at).getTime() : 0
      if (data?.data && stamp > remoteUpdatedAt.current) { remoteUpdatedAt.current = stamp; const remote = data.data as Database; saveLocalDatabase(remote); acknowledged.current = remote; setDatabase(remote) }
    }
    const channel = client.channel('fieldwork-workspace-' + userId).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'user_workspaces', filter: 'user_id=eq.' + userId }, payload => { const row = payload.new as { data?: Database; updated_at?: string }; const stamp = row.updated_at ? new Date(row.updated_at).getTime() : Date.now(); const remote = row.data; if (remote && stamp > remoteUpdatedAt.current) { remoteUpdatedAt.current = stamp; saveLocalDatabase(remote); acknowledged.current = remote; setDatabase(remote) } }).subscribe()
    window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh)
    return () => { window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); void client.removeChannel(channel) }
  }, [signedInAccount, setDatabase])

  useEffect(() => {
    if (!supabase || !cloudUser.current || !hydrated.current || !navigator.onLine || acknowledged.current === database) return
    const client = supabase
    const timer = window.setTimeout(async () => {
      setUpdating(true)
      const { error } = await client.from('user_workspaces').upsert({ user_id: cloudUser.current, data: { ...database, lastModified: new Date().toISOString() }, updated_at: new Date().toISOString() })
      setUpdating(false)
      if (!error) { acknowledged.current = database; setSynced(true) }
      else { enqueueRetry(database); setMessage('Cloud save failed. Local changes are kept.') }
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [database])
  useEffect(() => {
    if (!supabase) return
    const client = supabase
    const flush = async () => {
      if (!cloudUser.current || !hydrated.current || !navigator.onLine) return
      try {
        const queued = JSON.parse(localStorage.getItem(retryKey) ?? 'null') as RetryEntry | null
        if (!queued || new Date(queued.queuedAt).getTime() < Date.now() - 24 * 60 * 60 * 1000) return
        const { error } = await client.from('user_workspaces').upsert({ user_id: cloudUser.current, data: queued.database, updated_at: new Date().toISOString() })
        if (!error) localStorage.removeItem(retryKey)
      } catch (error) { Sentry.captureException(error) }
    }
    window.addEventListener('online', flush)
    void flush()
    return () => window.removeEventListener('online', flush)
  }, [signedInAccount])

  function setPairing(value: Pairing | null) {
    pairing.current = value
    setCode(value?.code ?? '')
    try {
      if (!canWrite()) return
      if (value) localStorage.setItem(deviceKey(storageKey), JSON.stringify(value))
      else localStorage.removeItem(deviceKey(storageKey))
    } catch {
      setMessage('Browser storage is unavailable. Pairing may be lost after reload.')
    }
  }

  function showConflict(value: Snapshot | null) {
    pendingConflict.current = value
    setConflict(value)
  }

  const run = useCallback(async (operation: () => Promise<void>) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setMessage('')
    try {
      await operation()
      setSynced(true)
    } catch (error) {
      setSynced(false)
      setMessage(error instanceof Error ? error.message : 'Cloud sync is unavailable.')
    } finally {
      running.current = false
      setBusy(false)
      setUpdating(false)
      if (retryQueued.current) {
        retryQueued.current = false
        queueMicrotask(() => retry.current())
      }
    }
  }, [])

  const acceptSnapshot = useCallback(async (secret: string, remote: Snapshot, expected: Database) => {
    const baseline = await fingerprint(remote.database)
    if (!allowed.current || latest.current !== expected) {
      showConflict(remote)
      return
    }
    if (!canWrite()) return
    saveLocalDatabase(remote.database)
    latest.current = remote.database
    acknowledged.current = remote.database
    setPairing({ code: secret, revision: remote.revision, baseline })
    setDatabase(current => current === expected ? remote.database : current)
    showConflict(null)
  }, [setDatabase])

  const reconcile = useCallback(() => {
    const linked = pairing.current
    if (!signedInAccount || !cloudConfigured || !linked || !allowed.current || !navigator.onLine || pendingConflict.current) return
    if (isAccountCode(linked.code) && linked.code !== signedInAccount) return
    if (running.current) {
      retryQueued.current = true
      return
    }
    void run(async () => {
      const current = latest.current
      const baseline = await fingerprint(current)
      if (!linked.baseline) {
        const remote = await syncWorkspace(linked.code, 'read')
        if (!remote) throw new Error('The account workspace is missing.')
        showConflict(remote)
        return
      }
      if (baseline !== linked.baseline) {
        setUpdating(true)
        const response = await syncWorkspace(linked.code, 'write', current, linked.revision)
        if (response) {
          acknowledged.current = current
          setPairing({ ...linked, baseline, revision: response.revision })
          return
        }
        const remote = await syncWorkspace(linked.code, 'read')
        if (!remote) throw new Error('The paired cloud workspace is missing. Disconnect to create a new code.')
        if (canonicalSnapshot(remote.database) === canonicalSnapshot(current)) {
          acknowledged.current = current
          setPairing({ ...linked, baseline, revision: remote.revision })
          return
        }
        showConflict(remote)
        return
      }
      const remote = await syncWorkspace(linked.code, 'read')
      if (!remote) throw new Error('The paired cloud workspace is missing. Disconnect to create a new code.')
      if (latest.current === current && remote.revision !== linked.revision) {
        await acceptSnapshot(linked.code, remote, current)
      } else if (remote.revision === linked.revision) {
        acknowledged.current = current
      }
    })
  }, [run, acceptSnapshot, signedInAccount])
  retry.current = reconcile

  useEffect(() => {
    if (!code || conflict || !canSync || !cloudConfigured) return
    if (acknowledged.current === database) return
    const timeout = window.setTimeout(reconcile, 500)
    return () => window.clearTimeout(timeout)
  }, [database, code, conflict, canSync, reconcile])

  useEffect(() => {
    function refresh() {
      setOnline(navigator.onLine)
      if (!document.hidden) reconcile()
    }
    const timer = window.setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    window.addEventListener('offline', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [reconcile])

  function pair(secret?: string) {
    if (!signedInAccount) return
    return run(async () => {
      setUpdating(true)
      const current = latest.current
      const nextCode = secret ?? createCode()
      if (secret) {
        const remote = await syncWorkspace(secret, 'read')
        if (!remote) throw new Error('No workspace was found for this sync code.')
        if (latest.current !== current) throw new Error('Local data changed while pairing. Try pairing again.')
        await acceptSnapshot(secret, remote, current)
        if (pendingConflict.current && !pairing.current) {
          showConflict(null)
          throw new Error('Local data changed while pairing. Try pairing again.')
        }
      } else {
        const baseline = await fingerprint(current)
        const remote = await syncWorkspace(nextCode, 'create', current)
        if (!remote) throw new Error('Could not generate a unique sync code. Try again.')
        acknowledged.current = current
        setPairing({ code: nextCode, revision: remote.revision, baseline })
      }
    })
  }

  function connectAccount(userId: string) {
    return run(async () => {
      if (pairing.current) throw new Error('Disconnect the current workspace before switching sync methods.')
      setUpdating(true)
      const current = latest.current
      const code = accountCode(userId)
      const baseline = await fingerprint(current)
      const remote = await syncWorkspace(code, 'read')
      if (remote) {
        setPairing({ code, revision: remote.revision, baseline: '' })
        showConflict(remote)
        return
      }
      const created = await syncWorkspace(code, 'create', current)
      if (!created) throw new Error('Another device started syncing. Try again to review its workspace.')
      acknowledged.current = current
      setPairing({ code, revision: created.revision, baseline })
    })
  }

  function resolve(useCloud: boolean) {
    const linked = pairing.current
    const remote = pendingConflict.current
    if (!linked || !remote) return
    void run(async () => {
      setUpdating(true)
      const current = latest.current
      if (useCloud) {
        await acceptSnapshot(linked.code, remote, current)
        return
      }
      const baseline = await fingerprint(current)
      const response = await syncWorkspace(linked.code, 'write', current, remote.revision)
      if (response) {
        acknowledged.current = current
        setPairing({ ...linked, baseline, revision: response.revision })
        showConflict(null)
        return
      }
      const newer = await syncWorkspace(linked.code, 'read')
      if (!newer) throw new Error('The paired cloud workspace is missing.')
      showConflict(newer)
      throw new Error('The cloud changed again. Review your choice and retry.')
    })
  }

  function disconnect() {
    showConflict(null)
    setPairing(null)
    acknowledged.current = null
    setMessage('')
    setSynced(false)
  }

  const accountNeedsSignIn = isAccountCode(code) && code !== signedInAccount
  const lastSaved = acknowledged.current
  const status = !canSync ? 'Storage unavailable'
    : !online ? 'Offline · Saved locally'
    : accountNeedsSignIn ? 'Offline · Saved locally'
    : conflict ? 'Review sync conflict'
    : updating || (busy && !synced) ? 'Syncing…'
    : !cloudConfigured || !code || !synced ? 'Offline · Saved locally'
    : lastSaved !== database ? 'Syncing…' : 'Synced'
  return { code, signedIn: Boolean(signedInAccount), busy, message, conflict: accountNeedsSignIn ? null : conflict, status, pair, connectAccount, resolve, disconnect, syncNow: reconcile, configured: cloudConfigured, canSync }
}

export type CloudSync = ReturnType<typeof useCloudSync>
