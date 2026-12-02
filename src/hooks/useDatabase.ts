import type { Database } from '../types'
import { useLayoutEffect, useState } from 'react'
import { demoData, parseBackup } from '../utils/data'

const storageKey = 'fieldwork-v1'

export function saveLocalDatabase(database: Database) {
  localStorage.setItem(storageKey, JSON.stringify(database))
}
function initialize() {
  try {
    const raw = localStorage.getItem(storageKey)
    if (raw) return { database: parseBackup(raw), warning: '' }
    return { database: demoData(), warning: '' }
  } catch {
    return { database: demoData(), warning: 'Saved data could not be loaded. Export a backup before leaving this page.' }
  }
}

export function useDatabase() {
  const [initial] = useState(initialize)
  const [database, setDatabase] = useState(initial.database)
  const [warning, setWarning] = useState(initial.warning)
  useLayoutEffect(() => {
    if (initial.warning && database === initial.database) return
    try {
      saveLocalDatabase(database)
      setWarning('')
    } catch {
      setWarning('Browser storage is unavailable or full. Export a backup to keep your changes.')
    }
  }, [database, initial])
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = database.theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', database.theme === 'dark' ? '#13282b' : '#edf6f4')
  }, [database.theme])
  return { database, setDatabase, warning }
}
