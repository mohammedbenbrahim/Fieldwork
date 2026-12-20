import { createClient } from '@supabase/supabase-js'
import type { Database } from '../types'
import { parseBackup } from '../utils/data'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

function configuredClient() {
  if (!url || !key || !/^https:\/\//i.test(url)) return null
  try {
    const endpoint = new URL(url)
    if (endpoint.username || endpoint.password || endpoint.pathname !== '/' || endpoint.search || endpoint.hash) return null
    return createClient(endpoint.origin, key, {
      auth: { persistSession: true, detectSessionInUrl: false, autoRefreshToken: true },
    })
  } catch {
    return null
  }
}

export const supabase = configuredClient()
export const cloudConfigured = supabase !== null
export const validCode = (code: string) => /^fieldwork-[0-9a-f]{64}$/.test(code)

export const accountCode = (userId: string) => 'account:' + userId
export const isAccountCode = (code: string) => /^account:[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(code)

export function createCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return 'fieldwork-' + Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function fingerprint(database: Database) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(database)))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

export interface Snapshot { database: Database; revision: string }

export async function syncWorkspace(code: string, action: 'read' | 'create' | 'write', database?: Database, revision?: string): Promise<Snapshot | null> {
  if (!supabase) throw new Error('Cloud sync is unavailable.')
  const args = { p_action: action, p_payload: database, p_expected: revision }
  const request = isAccountCode(code)
    ? supabase.rpc('fieldwork_account_sync', { ...args, p_owner: code.slice('account:'.length) })
    : supabase.rpc('fieldwork_sync', { ...args, p_code: code })
  const { data, error } = await request.abortSignal(AbortSignal.timeout(10000))
  if (error) {
    if (error.code === 'PGRST202') throw new Error(isAccountCode(code)
      ? 'Run supabase-accounts.sql in the Supabase SQL Editor to enable account sync.'
      : 'Cloud sync needs the Fieldwork SQL setup.')
    if (error.code === '42501' || error.code === 'PGRST301') throw new Error('Sign in to the linked Fieldwork account to resume sync.')
    if (['22023', '23502', '23514'].includes(error.code)) throw new Error('The workspace snapshot exceeds the cloud limit or is invalid.')
    throw new Error('Could not reach cloud sync. Local changes are kept.')
  }
  if (data === null) return null
  if (typeof data.revision !== 'string') throw new Error('The cloud snapshot has an invalid revision.')
  return { database: parseBackup(JSON.stringify(data.payload)), revision: data.revision }
}
