import { useEffect, useRef, useState } from 'react'
import { Check, ChevronsUpDown, Pencil, Plus, Trash2 } from 'lucide-react'
import type { Workspace } from '../types'

export default function WorkspaceSwitcher({ workspace, workspaces, select, add, rename, remove }: {
  workspace: Workspace; workspaces: Workspace[]; select: (id: string) => void; add: () => void
  rename: (item: Workspace) => void; remove: (item: Workspace) => void
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') { event.preventDefault(); setOpen(false); trigger.current?.focus() }
    }
    window.addEventListener('pointerdown', outside)
    window.addEventListener('keydown', escape, true)
    return () => {
      window.removeEventListener('pointerdown', outside)
      window.removeEventListener('keydown', escape, true)
    }
  }, [open])

  return <div className="workspace-picker" ref={root}>
    <div className="workspace-controls">
      <button ref={trigger} className="workspace-select workspace-trigger" aria-expanded={open} aria-controls="workspace-options" onClick={() => setOpen(!open)}>
        <span className="workspace-avatar">{workspace.name.slice(0, 1).toUpperCase()}</span><strong>{workspace.name}</strong><ChevronsUpDown size={15}/>
      </button>
      <button className="icon" title="Rename workspace" aria-label="Rename workspace" onClick={() => { setOpen(false); rename(workspace) }}>
        <Pencil size={15}/>
      </button>
    </div>
    {open && <div className="workspace-options" id="workspace-options" aria-label="Workspaces">
      {workspaces.map(item => <div className="workspace-option" key={item.id}>
        <button className="workspace-choice" aria-current={item.id === workspace.id ? 'true' : undefined} onClick={() => { select(item.id); setOpen(false) }}>
          <span>{item.name}</span>{item.id === workspace.id && <Check size={15}/>}
        </button>
        <button className="icon" title={'Rename ' + item.name} onClick={() => { setOpen(false); rename(item) }}><Pencil size={14}/></button>
        {!item.demo && <button className="icon" title={'Delete ' + item.name} disabled={workspaces.length === 1} onClick={() => { setOpen(false); remove(item) }}><Trash2 size={14}/></button>}
      </div>)}
      <button className="workspace-add" onClick={() => { setOpen(false); add() }}><Plus size={16}/> New workspace</button>
    </div>}
  </div>
}
