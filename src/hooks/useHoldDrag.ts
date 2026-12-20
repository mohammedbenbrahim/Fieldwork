import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type TouchEvent as ReactTouchEvent } from 'react'
import type { PagePlacement } from '../utils/pageOrder'

export interface DragItem { kind: 'page' | 'task'; id: string; title: string }
export interface DropTarget { zone: 'page' | 'root' | 'task' | 'lane' | 'date'; id: string; position: PagePlacement }
interface Point { x: number; y: number }
interface Gesture {
  item: DragItem
  origin: Point
  point: Point
  touchId?: number
  active: boolean
  timer: number
}

function hit(point: Point): DropTarget | null {
  let node = document.elementFromPoint(point.x, point.y)?.closest<HTMLElement>('[data-drop-zone]')
  // The gap between cards is an insertion point, not the end of the lane.
  if (node?.dataset.dropZone === 'lane') {
    const stack = node.querySelector('.cards')
    const bounds = stack?.getBoundingClientRect()
    if (stack && bounds && point.y >= bounds.top && point.y <= bounds.bottom) {
      const cards = Array.from(stack.querySelectorAll<HTMLElement>('.task-card'))
      node = cards.find(card => card.getBoundingClientRect().bottom >= point.y) ?? cards.at(-1) ?? node
    }
  }
  const zone = node?.dataset.dropZone as DropTarget['zone'] | undefined
  const id = node?.dataset.dropId
  if (!node || !zone || !id) return null
  const bounds = node.getBoundingClientRect()
  const fraction = (point.y - bounds.top) / bounds.height
  const position = zone === 'root' ? 'root' : (zone === 'date' || zone === 'page' && fraction >= .25 && fraction <= .75) ? 'inside' : fraction < .5 ? 'before' : 'after'
  return { zone, id, position }
}

export function useHoldDrag(options: {
  canDrop: (item: DragItem, target: DropTarget) => boolean
  drop: (item: DragItem, target: DropTarget) => void
  edge: (item: DragItem, point: Point) => void
}) {
  const callbacks = useRef(options)
  callbacks.current = options
  const current = useRef<Gesture | null>(null)
  const suppressClick = useRef(0)
  const [active, setActive] = useState<{ item: DragItem; point: Point; target: DropTarget | null } | null>(null)

  function paint(gesture: Gesture) {
    callbacks.current.edge(gesture.item, gesture.point)
    const target = hit(gesture.point)
    setActive({ item: gesture.item, point: gesture.point, target: target && callbacks.current.canDrop(gesture.item, target) ? target : null })
  }

  const frame = useRef(0)
  function scrollEdges() {
    const gesture = current.current
    if (!gesture?.active) return
    const { x, y } = gesture.point
    const element = document.elementFromPoint(x, y)
    const stack = element?.closest<HTMLElement>('.page-nav')
    const speed = (at: number, low: number, high: number) =>
      at < low + 42 ? -9 : at > high - 42 ? 9 : 0
    let moved = false
    if (stack) {
      const rect = stack.getBoundingClientRect()
      const before = stack.scrollTop
      stack.scrollBy({ top: speed(y, rect.top, rect.bottom), behavior: 'instant' })
      moved = before !== stack.scrollTop
    }
    const board = element?.closest<HTMLElement>('.board')
    if (board && board.scrollWidth > board.clientWidth) {
      const rect = board.getBoundingClientRect()
      const before = board.scrollLeft
      board.scrollBy({ left: speed(x, rect.left, rect.right), behavior: 'instant' })
      moved ||= before !== board.scrollLeft
    }
    if (!moved && !element?.closest('.sidebar')) {
      const before = scrollY
      window.scrollBy({ top: speed(y, 66, innerHeight - (innerWidth < 768 ? 78 : 0)), behavior: 'instant' })
      moved = before !== scrollY
    }
    if (moved) paint(gesture)
    frame.current = requestAnimationFrame(scrollEdges)
  }
  function activate(gesture: Gesture) {
    if (current.current !== gesture || gesture.active) return
    gesture.active = true
    document.documentElement.classList.add('hold-dragging')
    window.getSelection()?.removeAllRanges()
    frame.current = requestAnimationFrame(scrollEdges)
  }

  useEffect(() => {
    function finish(commit: boolean) {
      const gesture = current.current
      if (!gesture) return
      cancelAnimationFrame(frame.current)
      clearTimeout(gesture.timer)
      current.current = null
      if (!gesture.active) return
      suppressClick.current = performance.now() + 350
      document.documentElement.classList.remove('hold-dragging')
      setActive(null)
      const target = commit ? hit(gesture.point) : null
      if (target && callbacks.current.canDrop(gesture.item, target)) callbacks.current.drop(gesture.item, target)
    }

    function move(point: Point, event: Event) {
      const gesture = current.current
      if (!gesture) return
      gesture.point = point
      if (!gesture.active) {
        const distance = Math.hypot(point.x - gesture.origin.x, point.y - gesture.origin.y)
        if (gesture.touchId !== undefined) {
          if (distance > 9) finish(false)
          return
        }
        if (distance < 5) return
        activate(gesture)
      }
      if (event.cancelable) event.preventDefault()
      paint(gesture)
    }

    function mouseMove(event: MouseEvent) {
      if (current.current?.touchId === undefined) move({ x: event.clientX, y: event.clientY }, event)
    }
    function mouseUp(event: MouseEvent) {
      const gesture = current.current
      if (!gesture || gesture.touchId !== undefined || event.button !== 0) return
      gesture.point = { x: event.clientX, y: event.clientY }
      finish(true)
    }
    function trackedTouch(event: TouchEvent) {
      return Array.from(event.changedTouches).find(touch => touch.identifier === current.current?.touchId)
    }
    function touchMove(event: TouchEvent) {
      if (event.touches.length > 1) return finish(false)
      const touch = trackedTouch(event)
      if (touch) move({ x: touch.clientX, y: touch.clientY }, event)
    }
    function touchEnd(event: TouchEvent) {
      const touch = trackedTouch(event)
      if (!touch || !current.current) return
      current.current.point = { x: touch.clientX, y: touch.clientY }
      if (current.current.active && event.cancelable) event.preventDefault()
      finish(true)
    }
    function cancel() { finish(false) }
    function keydown(event: KeyboardEvent) { if (event.key === 'Escape') cancel() }
    function context(event: MouseEvent) { if (current.current) event.preventDefault() }
    function click(event: MouseEvent) {
      if (event.detail === 0 || performance.now() > suppressClick.current) return
      suppressClick.current = 0
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    window.addEventListener('mousemove', mouseMove)
    window.addEventListener('mouseup', mouseUp)
    window.addEventListener('touchmove', touchMove, { passive: false })
    window.addEventListener('touchend', touchEnd, { passive: false })
    window.addEventListener('touchcancel', cancel)
    window.addEventListener('blur', cancel)
    window.addEventListener('keydown', keydown)
    window.addEventListener('contextmenu', context)
    window.addEventListener('click', click, true)
    return () => {
      cancelAnimationFrame(frame.current)
      if (current.current) clearTimeout(current.current.timer)
      document.documentElement.classList.remove('hold-dragging')
      window.removeEventListener('mousemove', mouseMove)
      window.removeEventListener('mouseup', mouseUp)
      window.removeEventListener('touchmove', touchMove)
      window.removeEventListener('touchend', touchEnd)
      window.removeEventListener('touchcancel', cancel)
      window.removeEventListener('blur', cancel)
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('contextmenu', context)
      window.removeEventListener('click', click, true)
    }
  }, [])

  function start(item: DragItem, point: Point, touchId?: number) {
    if (current.current) return
    suppressClick.current = 0
    const gesture: Gesture = { item, point, origin: point, touchId, active: false, timer: 0 }
    if (touchId !== undefined) gesture.timer = window.setTimeout(() => {
      if (current.current !== gesture) return
      activate(gesture)
      paint(gesture)
    }, 230)
    current.current = gesture
  }

  function source(item: DragItem) {
    function excluded(target: EventTarget | null) {
      return target instanceof Element && Boolean(target.closest('input, select, textarea, a, [contenteditable], [data-no-drag], button:not(.card-title, .page-link, .calendar-task, .grip)'))
    }
    return {
      onMouseDown: (event: ReactMouseEvent) => {
        if (event.button === 0 && !excluded(event.target)) start(item, { x: event.clientX, y: event.clientY })
      },
      onTouchStart: (event: ReactTouchEvent) => {
        const touch = event.changedTouches[0]
        if (event.touches.length === 1 && touch && !excluded(event.target)) start(item, { x: touch.clientX, y: touch.clientY }, touch.identifier)
      },
    }
  }
  function keyboardMove(item: DragItem, target: DropTarget) {
    if (!current.current && callbacks.current.canDrop(item, target)) callbacks.current.drop(item, target)
  }
  return { active, source, keyboardMove }
}
export type HoldDrag = ReturnType<typeof useHoldDrag>
