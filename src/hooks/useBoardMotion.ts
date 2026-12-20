import { useLayoutEffect, useRef } from 'react'
import type { View } from '../types'

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const settle = { duration: 220, easing: 'cubic-bezier(.22,1,.36,1)' }
const cards = () => document.querySelectorAll<HTMLElement>('.board .task-card[data-drop-id]')

export function useBoardMotion(view: View) {
  const previous = useRef(view)
  const snapshot = useRef<Map<string, { rect: DOMRect; done: boolean; dragging: boolean }> | null>(null)

  useLayoutEffect(() => {
    const from = previous.current
    previous.current = view
    if (from === view || reduced()) return
    const pill = Array.from(document.querySelectorAll<HTMLElement>('[data-view] .view-pill')).find(node => node.offsetWidth)
    const old = pill?.closest('nav, .views')?.querySelector<HTMLElement>('[data-view="' + from + '"]')
    if (!pill || !old) return
    const a = old.getBoundingClientRect()
    const b = pill.getBoundingClientRect()
    if (!b.width) return
    pill.animate([
      { transform: 'translate(' + (a.x - b.x) + 'px,' + (a.y - b.y) + 'px) scaleX(' + a.width / b.width + ')' },
      { transform: 'none' },
    ], settle)
  }, [view])

  // Measure just before a move, so scrolling between renders doesn't affect offsets.
  useLayoutEffect(() => {
    const before = snapshot.current
    snapshot.current = null
    if (!before || reduced()) return
    cards().forEach(card => {
      const old = before.get(card.dataset.dropId!)
      if (!old) return
      const next = card.getBoundingClientRect()
      const dx = old.rect.x - next.x
      const dy = old.rect.y - next.y
      const done = card.classList.contains('is-complete')
      if (old.done !== done) {
        card.animate([{ opacity: old.done ? .85 : 1 }, { opacity: done ? .85 : 1 }], { duration: 200, easing: 'ease' })
        card.querySelector('.card-title')?.animate([
          { color: old.done ? 'var(--muted)' : 'var(--text)' }, {},
        ], { duration: 200, easing: 'ease' })
      }
      if (!dx && !dy && !old.dragging && done === old.done) return
      // Keep entry inside the destination scrollport rather than crossing clipped lanes.
      const x = Math.abs(dx) > 40 ? Math.sign(dx) * 18 : dx
      const y = Math.abs(dx) > 40 ? 5 : Math.max(-next.height, Math.min(next.height, dy))
      card.animate([
        { translate: x + 'px ' + y + 'px', scale: old.dragging ? '1.02' : '1' },
        { translate: '0px 0px', scale: '1' },
      ], settle)
    })
  })

  return function captureBoard() {
    if (view !== 'board' || reduced()) return
    const before: NonNullable<typeof snapshot.current> = new Map()
    cards().forEach(card => before.set(card.dataset.dropId!, {
      rect: card.getBoundingClientRect(),
      done: card.classList.contains('is-complete'),
      dragging: card.hasAttribute('data-drag-source'),
    }))
    snapshot.current = before
  }
}
