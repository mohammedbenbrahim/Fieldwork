import { useState } from 'react'
import { Pencil } from 'lucide-react'

export default function PageSubtitle({ description, save }: { description: string; save: (description: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  function commit(value: string) {
    if (value.trim() !== description) save(value.trim())
    setEditing(false)
  }
  if (editing) return <input autoFocus className="page-subtitle-input" aria-label="Page subtitle" maxLength={240} value={draft} onChange={event => setDraft(event.target.value)}
    onBlur={event => commit(event.currentTarget.value)}
    onKeyDown={event => {
      if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur() }
      if (event.key === 'Escape') { event.preventDefault(); setEditing(false) }
    }} />
  return <button className="page-subtitle" title="Edit page subtitle" onClick={() => { setDraft(description); setEditing(true) }}><span>{description || 'Add a subtitle'}</span><Pencil size={14}/></button>
}
