import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import type { Priority, Status, TagColor } from '../types'
import { colorForTag, takeTagTokens } from '../utils/tags'

const priorityMap = { high: 'High', urgent: 'Urgent', med: 'Medium', low: 'Low' } as const

export default function InlineTask({ status, known, colors, add, request = 0, extraClass = '' }: {
  status: Status; known: string[]; colors: Record<string, TagColor>; add: (title: string, status: Status, tags: string[], priority: Priority) => void; extraClass?: string; request?: number
}) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  useEffect(() => { if (request) setOpen(true) }, [request])
  const tail = text.match(/(?:^|\s)#(?:"([^"]*)|([^\s#"!]*))$/)
  const term = (tail?.[1] ?? tail?.[2])?.toLowerCase()
  const suggestions = term === undefined ? [] : known.filter(name => name.toLowerCase().includes(term)).slice(0, 5)
  if (!open) return <button className={'add-lane ' + extraClass} onClick={() => setOpen(true)}><Plus size={15}/> Add task</button>
  return <form className={'inline-task ' + extraClass} onSubmit={event => {
    event.preventDefault()
    const { title: taggedTitle, tags } = takeTagTokens(text)
    let priority: Priority = 'Medium'
    const title = taggedTitle.replace(/(^|\s)!(high|urgent|med|low)\b/gi, (_, _prefix, value: string) => {
      priority = priorityMap[value.toLowerCase() as keyof typeof priorityMap]
      return ' '
    }).trim().replace(/\s{2,}/g, ' ')
    if (!title || term === '') return
    add(title, status, tags, priority)
    setText('')
    event.currentTarget.querySelector('input')?.focus()
  }}>
    <input autoFocus aria-label={'Inline task in ' + status} value={text} placeholder="Task title #tag !high" maxLength={500}
      onChange={event => setText(event.target.value)} onKeyDown={event => {
        if (event.key === 'Escape') { event.preventDefault(); setText(''); setOpen(false) }
      }}/>
    <div className="inline-task-actions"><button className="button primary" disabled={!text.trim()}>Add</button><button type="button" className="button secondary" onClick={() => setOpen(false)}>Close</button></div>
    {suggestions.length > 0 && <div className="capture-suggestions" aria-label="Tag suggestions">{suggestions.map(name =>
      <button type="button" key={name} onClick={event => {
        setText(text.slice(0, tail?.index).trimEnd() + ' #' + (/\s/.test(name) ? '"' + name + '"' : name) + ' ')
        event.currentTarget.closest('form')?.querySelector('input')?.focus()
      }}><span className="tag" data-color={colorForTag(name, colors)}>{name}</span></button>)}</div>}
  </form>
}
