import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { CalendarDays, Check, FolderInput, Trash2, Undo2 } from 'lucide-react'
import type { Task } from '../types'

export interface TaskActions {
  revealed: string
  reveal: (id: string) => void
  toggle: (task: Task) => void
  today: (task: Task) => void
  move: (task: Task) => void
  remove: (task: Task) => void
}

interface Gesture {
  id: number
  x: number
  y: number
  horizontal: boolean
  start: number
  distance: number
}

const railWidth = 192
const completeThreshold = 74

export default function SwipeTask({ task, actions, children }: { task: Task; actions: TaskActions; children: ReactNode }) {
  const gesture = useRef<Gesture | null>(null)
  const suppressClick = useRef(false)
  const [offset, setOffset] = useState<number | null>(null)
  const opened = actions.revealed === task.id

  function start(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse' || !event.isPrimary || !matchMedia('(width < 768px)').matches) return
    if ((event.target as Element).closest('.board, input, select, textarea, [data-no-drag]') || event.clientX < 16 || event.clientX > innerWidth - 16) return
    suppressClick.current = false
    const start = opened ? -railWidth : 0
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false, start, distance: start }
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const current = gesture.current
    if (!current || current.id !== event.pointerId) return
    if (!current.horizontal) {
      if (document.documentElement.classList.contains('hold-dragging')) {
        gesture.current = null
        return
      }
      const dx = Math.abs(event.clientX - current.x)
      const dy = Math.abs(event.clientY - current.y)
      if (dy > 12 && dy >= dx) { gesture.current = null; return }
      if (dx < 12 || dx <= dy * 1.25) return
      current.horizontal = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    const distance = current.start + event.clientX - current.x
    current.distance = distance > 0 ? Math.min(distance, 116) : Math.max(distance, -railWidth)
    setOffset(current.distance)
  }

  function finish(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    const current = gesture.current
    if (!current || current.id !== event.pointerId) return
    gesture.current = null
    setOffset(null)
    if (!current.horizontal) return
    suppressClick.current = true
    if (cancelled) return
    if (current.distance > completeThreshold && !opened) {
      actions.reveal('')
      actions.toggle(task)
      return
    }
    actions.reveal(current.distance < -48 ? task.id : '')
  }

  const distance = offset ?? (opened ? -railWidth : 0)
  return <div className="task-swipe" data-swiping={offset !== null || undefined}
    style={{ '--swipe-offset': distance + 'px' } as React.CSSProperties}>
    {distance > 0 && <div className="swipe-complete" aria-hidden="true">{task.status === 'Done' ? <Undo2 size={21} /> : <Check size={23} />}</div>}
    {(opened || distance < 0) && <div className="swipe-actions" data-no-drag inert={!opened || offset !== null}>
      <button onClick={() => { actions.reveal(''); actions.today(task) }}><CalendarDays size={16}/>Today</button>
      <button onClick={() => { actions.reveal(''); actions.move(task) }}><FolderInput size={16}/>Move</button>
      <button className="swipe-delete" onClick={() => { actions.reveal(''); actions.remove(task) }}><Trash2 size={16}/>Delete</button>
    </div>}
    <div className="swipe-surface" onPointerDown={start} onPointerMove={move}
      onPointerUp={finish} onPointerCancel={event => finish(event, true)}
      onClickCapture={event => {
        if (event.detail === 0 || (!suppressClick.current && !opened)) return
        suppressClick.current = false
        if (opened) actions.reveal('')
        event.preventDefault()
        event.stopPropagation()
      }}>
      {children}
    </div>
  </div>
}
