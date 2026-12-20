import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export default function Dialog({ title, children, close, drawer = false, keyboardAware = false }: { title: string; children: ReactNode; close: () => void; drawer?: boolean; keyboardAware?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const start = useRef<number | null>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    const viewport = keyboardAware ? window.visualViewport : null
    function fitViewport() {
      if (!viewport || !dialog || viewport.scale !== 1) return
      dialog.style.setProperty('--sheet-viewport-height', viewport.height + 'px')
      dialog.style.setProperty('--sheet-keyboard-inset', Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) + 'px')
    }
    fitViewport()
    viewport?.addEventListener('resize', fitViewport)
    viewport?.addEventListener('scroll', fitViewport)
    return () => {
      viewport?.removeEventListener('resize', fitViewport)
      viewport?.removeEventListener('scroll', fitViewport)
      dialog?.close()
    }
  }, [keyboardAware])
  return <dialog ref={ref} data-keyboard-aware={keyboardAware || undefined} className={drawer ? 'dialog drawer' : 'dialog'} aria-label={title} onCancel={event => { event.preventDefault(); close() }}
    onClick={event => { if (event.target === event.currentTarget) { const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close() } }}>
    <div className="sheet-grab" aria-hidden="true"
      onPointerDown={event => {
        start.current = event.clientY
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={event => {
        if (start.current !== null) ref.current?.style.setProperty('--sheet-offset', Math.max(0, event.clientY - start.current) + 'px')
      }}
      onPointerUp={event => {
        const dismiss = start.current !== null && event.clientY - start.current > 90
        start.current = null
        ref.current?.style.removeProperty('--sheet-offset')
        if (dismiss) close()
      }}
      onPointerCancel={() => {
        start.current = null
        ref.current?.style.removeProperty('--sheet-offset')
      }}><span /></div>
    <header className="dialog-head"><h2>{title}</h2><button className="icon" title="Close" onClick={close}><X size={19} /></button></header>
    {children}
  </dialog>
}
