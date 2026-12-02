import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export default function Dialog({ title, children, close, drawer = false }: { title: string; children: ReactNode; close: () => void; drawer?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const start = useRef<number | null>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} className={drawer ? 'dialog drawer' : 'dialog'} aria-label={title} onCancel={event => { event.preventDefault(); close() }}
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
