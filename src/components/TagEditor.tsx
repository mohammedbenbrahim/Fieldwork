import { useId, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { tagColors, type TagColor } from '../types'
import { colorForTag, tagKey, tagName } from '../utils/tags'

export default function TagEditor({ tags, known, colors, add, remove }: {
  tags: string[]; known: string[]; colors: Record<string, TagColor>
  add: (name: string, color: TagColor) => void; remove: (name: string) => void
}) {
  const [name, setName] = useState('')
  const [color, setColor] = useState<TagColor | null>(null)
  const listId = useId()
  const draft = tagName(name)
  const selectedColor = color ?? colorForTag(draft, colors)
  return <section className="drawer-section tag-editor">
    <div className="section-head"><h3>Tags</h3></div>
    <div className="tags">{tags.map(tag => <button key={tagKey(tag)} className="tag removable-tag" data-color={colorForTag(tag, colors)} aria-label={'Remove tag ' + tag} onClick={() => remove(tag)}><span className="pill-label">{tag}</span><X size={13}/></button>)}</div>
    <form className="tag-form" onSubmit={event => {
      event.preventDefault()
      if (!draft) return
      add(draft, selectedColor)
      setName('')
      setColor(null)
    }}>
      <input aria-label="Tag name" placeholder="Pick or create a tag" list={listId} value={name} onChange={event => { setName(event.target.value); setColor(null) }} maxLength={40}/>
      <datalist id={listId}>{known.map(tag => <option value={tag} key={tag}/>)}</datalist>
      <select aria-label="Tag color" value={selectedColor} onChange={event => setColor(event.target.value as TagColor)}>{tagColors.map(color => <option key={color} value={color}>{color[0].toUpperCase()+color.slice(1)}</option>)}</select>
      <button className="icon" title="Add or recolor tag" disabled={!draft}><Plus size={17}/></button>
    </form>
  </section>
}
