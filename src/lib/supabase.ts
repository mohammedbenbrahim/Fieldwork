import { createClient } from '@supabase/supabase-js'
import type { Database } from '../types'
import { parseBackup } from '../utils/data'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

function configuredClient() {
  if (!url || !key || !/^https:\/\//i.test(url)) return null
  try {
    return createClient(url, key, {
      auth: { persistSession: false, detectSessionInUrl: false, autoRefreshToken: false },
    })
  } catch {
    return null
  }
}

const supabase = configuredClient()
export const cloudConfigured = supabase !== null
export const validCode = (code: string) => /^fieldwork-[0-9a-f]{64}$/.test(code)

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
  const { data, error } = await supabase.rpc('fieldwork_sync', {
    p_code: code, p_action: action, p_payload: database, p_expected: revision,
  }).abortSignal(AbortSignal.timeout(10000))
  if (error) {
    if (error.code === 'PGRST202') throw new Error('Cloud sync needs the Fieldwork SQL setup.')
    if (error.code === '22023') throw new Error('The workspace snapshot exceeds the cloud limit or is invalid.')
    throw new Error('Could not reach cloud sync. Local changes are kept.')
  }
  if (data === null) return null
  if (typeof data.revision !== 'string') throw new Error('The cloud snapshot has an invalid revision.')
  return { database: parseBackup(JSON.stringify(data.payload)), revision: data.revision }
}
