import { canWrite, deviceKey } from '../lib/device'
import { useEffect, useRef, useState } from 'react'

type Phase = 'focus' | 'break'
interface Timer { taskId: string; phase: Phase; remaining: number; endsAt: number | null }
const focusLength = 25 * 60_000
const breakLength = 5 * 60_000
const storageKey = 'fieldwork-focus-timer'

function restore(): Timer | null {
  try {
    const value = JSON.parse(localStorage.getItem(deviceKey(storageKey)) ?? 'null')
    return value && typeof value.taskId === 'string' && ['focus', 'break'].includes(value.phase) &&
      Number.isFinite(value.remaining) && value.remaining >= 0 &&
      (value.endsAt === null || Number.isFinite(value.endsAt)) ? value : null
  } catch {
    return null
  }
}

export function useFocusTimer(credit: (taskId: string, minutes: number) => void) {
  const [timer, setTimer] = useState(restore)
  const [now, setNow] = useState(Date.now)
  const timerRef = useRef(timer)
  const creditRef = useRef(credit)
  creditRef.current = credit
  function save(next: Timer | null) {
    timerRef.current = next
    setTimer(next)
    try {
      if (!canWrite()) return
      if (next) localStorage.setItem(deviceKey(storageKey), JSON.stringify(next))
      else localStorage.removeItem(deviceKey(storageKey))
    } catch { /* The active timer still works in memory. */ }
  }
  useEffect(() => {
    if (timer?.endsAt == null) return
    function tick() {
      const moment = Date.now()
      setNow(moment)
      const current = timerRef.current
      if (!current?.endsAt || current.endsAt > moment) return
      if (current.phase === 'focus') {
        const endsAt = current.endsAt + breakLength
        save(endsAt > moment ? { taskId: current.taskId, phase: 'break', remaining: breakLength, endsAt } : null)
        creditRef.current(current.taskId, 25)
      } else {
        save(null)
      }
    }
    tick()
    const pulse = window.setInterval(tick, 1000)
    window.addEventListener('focus', tick)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(pulse)
      window.removeEventListener('focus', tick)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [timer])

  function finish() {
    const current = timerRef.current
    if (!current) return
    save(null)
    if (current.phase === 'focus') {
      const left = current.endsAt === null ? current.remaining : Math.max(0, current.endsAt - Date.now())
      const minutes = Math.floor((focusLength - left) / 60_000)
      if (minutes > 0) creditRef.current(current.taskId, minutes)
    }
  }
  function start(taskId: string) {
    if (timerRef.current?.taskId === taskId) return
    finish()
    const moment = Date.now()
    setNow(moment)
    save({ taskId, phase: 'focus', remaining: focusLength, endsAt: moment + focusLength })
  }
  function toggle() {
    const current = timerRef.current
    if (!current) return
    const moment = Date.now()
    setNow(moment)
    if (current.endsAt !== null) save({ ...current, remaining: Math.max(0, current.endsAt - moment), endsAt: null })
    else save({ ...current, endsAt: moment + current.remaining })
  }
  const remaining = timer ? Math.max(0, Math.ceil((timer.endsAt === null ? timer.remaining : timer.endsAt - now) / 1000)) : 0
  return { timer, remaining, start, toggle, finish }
}
