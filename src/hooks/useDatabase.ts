import { canWrite, deviceKey } from '../lib/device'
import type { Database } from '../types'
import { useLayoutEffect, useRef, useState } from 'react'
import { demoData, parseBackup } from '../utils/data'

const storageKey = 'fieldwork-v1'

export function saveLocalDatabase(database: Database) {
  if (!canWrite()) throw new Error('Storage session changed.')
  localStorage.setItem(deviceKey(storageKey), JSON.stringify({ ...database, lastModified: database.lastModified ?? new Date().toISOString() }))
}
function initialize() {
  try {
    const raw = localStorage.getItem(deviceKey(storageKey))
    if (raw) return { database: parseBackup(raw), warning: '' }
    return { database: demoData(), warning: '' }
  } catch {
    return { database: demoData(), warning: 'Saved data could not be loaded. Export a backup before leaving this page.' }
  }
}

export function useDatabase() {
  const [initial] = useState(initialize)
  const [database, setDatabase] = useState(initial.database)
  const immediate = useRef(false)
  const [warning, setWarning] = useState(initial.warning)
  useLayoutEffect(() => {
    if (initial.warning && database === initial.database) return
    let saved = false
    function flush() {
      if (saved) return
      try {
        saveLocalDatabase(database)
        saved = true
        setWarning('')
      } catch {
        setWarning('Browser storage is unavailable or full. Export a backup to keep your changes.')
      }
    }
    if (immediate.current) {
      immediate.current = false
      flush()
      return
    }
    const hide = () => { if (document.hidden) flush() }
    const timer = window.setTimeout(flush, 350)
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', hide)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [database, initial])
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = database.theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', database.theme === 'dark' ? '#111615' : '#edf6f4')
  }, [database.theme])
  function commitMove(update: (data: Database) => Database) {
    immediate.current = true
    setDatabase(update)
  }
  return { database, setDatabase, commitMove, warning }
}
