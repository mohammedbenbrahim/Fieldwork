import { useState } from 'react'
import { CalendarDays, Clock3, Flag, Folder, Plus, Repeat2 } from 'lucide-react'
import type { Page, Workspace } from '../types'
import { formatDue } from '../utils/data'
import { parseCapture, recurrenceLabel, type Capture } from '../utils/schedule'

export default function QuickCapture({ pages, workspaces, pageId, due, seed = '', save, close }: {
  pages: Page[]; workspaces: Workspace[]; pageId: string; due: string; seed?: string
  save: (capture: Capture) => void; close: () => void
}) {
  const [text, setText] = useState(seed)
  const [selected, setSelected] = useState(pageId)
  const [suggestion, setSuggestion] = useState(0)
  const match = text.match(/(?:^|\s)#(?:"([^"]*)|([^\s#"!]*))$/)
  const term = (match?.[1] ?? match?.[2])?.toLowerCase()
  const suggestions = term === undefined ? [] : pages.filter(page => page.name.toLowerCase().includes(term)).slice(0, 7)
  const capture = parseCapture(text, pages, new Date(), selected, due)
  const folder = pages.find(page => page.id === capture.pageId)
  const canSave = Boolean(capture.title && folder && !capture.invalidFolder && term !== '')

  function choose(page: Page) {
    if (!match || match.index === undefined) return
    setSelected(page.id)
    setText(text.slice(0, match.index).trimEnd() + ' ')
    setSuggestion(0)
  }

  return <form className="editor quick-capture" onSubmit={event => {
    event.preventDefault()
    if (canSave) save(capture)
  }}>
    <label htmlFor="quick-task">Task name</label>
    <input id="quick-task" autoFocus autoComplete="off" maxLength={500} placeholder={'Write a task, e.g. Review budget tomorrow 2pm !high'} value={text}
      aria-controls={suggestions.length ? 'folder-suggestions' : undefined}
      onChange={event => { setText(event.target.value); setSuggestion(0) }}
      onKeyDown={event => {
        if (!suggestions.length) return
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()
          setSuggestion((suggestion + (event.key === 'ArrowDown' ? 1 : suggestions.length - 1)) % suggestions.length)
        }
        if (event.key === 'Enter' && (!canSave || event.altKey)) {
          event.preventDefault()
          choose(suggestions[suggestion])
        }
      }} />
    {suggestions.length > 0 && <div id="folder-suggestions" className="capture-suggestions" aria-label="Folder suggestions">
      {suggestions.map((page, index) => <button type="button" className={index === suggestion ? 'highlighted' : ''} key={page.id} onClick={() => choose(page)}>
        <span>{page.emoji} {page.name}</span><small>{workspaces.find(workspace => workspace.id === page.workspaceId)?.name}</small>
      </button>)}
    </div>}
    {!suggestions.length && capture.invalidFolder && <p className="capture-hint">Choose a matching folder. Put multi-word folder names in quotes or select a suggestion.</p>}
    <div className="capture-pills" aria-live="polite">
      {folder && <span className="capture-pill folder-pill"><Folder size={14} /><span className="pill-label" title={folder.name}>{folder.name}</span></span>}
      {capture.due && <span className="capture-pill date-pill"><CalendarDays size={14} />{formatDue(capture.due)}</span>}
      {capture.dueTime && <span className="capture-pill date-pill"><Clock3 size={14} />{capture.dueTime}</span>}
      {capture.priority && <span className="capture-pill priority-pill"><Flag size={14} />{capture.priority}</span>}
      {capture.recurrence && <span className="capture-pill repeat-pill"><Repeat2 size={14} />{recurrenceLabel(capture.recurrence)}</span>}
    </div>
    {!folder && <label>Folder<select value={selected} onChange={event => setSelected(event.target.value)}><option value="">Select a page</option>{pages.map(page => <option key={page.id} value={page.id}>{page.emoji} {page.name}</option>)}</select></label>}
    <p className="capture-hint">Try #Folder, !high, or every Monday.</p>
    <div className="dialog-actions"><button type="button" className="button secondary" onClick={close}>Cancel</button><button className="button primary" disabled={!canSave}><Plus size={16}/> Create task</button></div>
  </form>
}
