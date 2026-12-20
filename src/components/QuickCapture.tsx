import { useState } from 'react'
import { CalendarDays, Clock3, Flag, Folder, Plus, Repeat2 } from 'lucide-react'
import type { Page, TagColor, Workspace } from '../types'
import { colorForTag, tagKey, takeTagTokens, uniqueTags } from '../utils/tags'
import { formatDue } from '../utils/data'
import { parseCapture, recurrenceLabel, type Capture } from '../utils/schedule'
import { parseNaturalLanguageTask } from '../lib/ai'

export default function QuickCapture({ pages, workspaces, pageId, due, seed = '', save, close, known, colors }: {
  pages: Page[]; workspaces: Workspace[]; pageId: string; due: string; seed?: string
  known: string[]; colors: Record<string, TagColor>; save: (capture: Capture, tags: string[]) => void; close: () => void
}) {
  const [text, setText] = useState(seed)
  const [selected, setSelected] = useState(pageId)
  const [suggestion, setSuggestion] = useState(0)
  const [pickedTags, setPickedTags] = useState<string[]>([])
  const [aiBusy, setAiBusy] = useState(false)
  const [aiMessage, setAiMessage] = useState('')
  async function parseWithAi() {
    if (!text.trim()) return
    setAiBusy(true); setAiMessage('')
    try {
      const parsed = await parseNaturalLanguageTask(text, pages.map(page => page.name))
      const priorityToken = parsed.priority && parsed.priority !== 'medium' ? ` !${parsed.priority}` : ''
      setText(`${parsed.title || text}${parsed.dueDate ? ` ${parsed.dueDate}` : ''}${priorityToken}`)
      if (parsed.folder) { const folder = pages.find(page => page.name.toLowerCase() === parsed.folder?.toLowerCase()); if (folder) setSelected(folder.id) }
      setAiMessage('AI fields applied. Review before creating.')
    } catch (error) { setAiMessage(error instanceof Error ? error.message : 'AI request failed.') } finally { setAiBusy(false) }
  }
  const match = text.match(/(?:^|\s)#(?:"([^"]*)|([^\s#"!]*))$/)
  const term = (match?.[1] ?? match?.[2])?.toLowerCase()
  const folderMatches = term === undefined ? [] : pages.filter(page => page.name.toLowerCase().includes(term)).slice(0, 4)
  const tagMatches = term === undefined ? [] : known.filter(name => name.toLowerCase().includes(term)).slice(0, 4)
  const tagged = takeTagTokens(text, name => pages.some(page => tagKey(page.name) === tagKey(name)))
  const tags = uniqueTags([...pickedTags, ...tagged.tags])
  const suggestions = [
    ...folderMatches.map(page => ({ id: 'page:' + page.id, label: page.emoji + ' ' + page.name, detail: workspaces.find(workspace => workspace.id === page.workspaceId)?.name, color: undefined, choose: () => setSelected(page.id) })),
    ...tagMatches.map(name => ({ id: 'tag:' + name, label: '#' + name, detail: 'Tag', color: colorForTag(name, colors), choose: () => setPickedTags(tags => uniqueTags([...tags, name])) })),
  ]
  const capture = parseCapture(tagged.title, pages, new Date(), selected, due)
  const folder = pages.find(page => page.id === capture.pageId)
  const canSave = Boolean(capture.title && folder && !capture.invalidFolder && term !== '')

  function choose(option: typeof suggestions[number]) {
    if (!match || match.index === undefined) return
    option.choose()
    setText(text.slice(0, match.index).trimEnd() + ' ')
    setSuggestion(0)
  }

  return <form className="editor quick-capture" onSubmit={event => {
    event.preventDefault()
    if (canSave) save(capture, tags)
  }}>
    <label htmlFor="quick-task">Task name</label>
    <button type="button" className="button secondary ai-parse" disabled={aiBusy || !text.trim()} onClick={parseWithAi}>{aiBusy ? '✨ Parsing…' : '✨ AI Parse'}</button>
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
      {suggestions.map((option, index) => <button type="button" className={index === suggestion ? 'highlighted' : ''} key={option.id} onClick={() => choose(option)}>
        <span className={option.color ? "tag" : undefined} data-color={option.color}>{option.label}</span><small>{option.detail}</small>
      </button>)}
    </div>}
    {aiMessage && <p className="capture-hint" role="status">{aiMessage}</p>}
    {!suggestions.length && capture.invalidFolder && <p className="capture-hint">Choose a matching folder. Put multi-word folder names in quotes or select a suggestion.</p>}
    <div className="capture-pills" aria-live="polite">
      {folder && <span className="capture-pill folder-pill"><Folder size={14} /><span className="pill-label" title={folder.name}>{folder.name}</span></span>}
      {tags.map(tag => <span className="capture-pill" key={tagKey(tag)} data-color={colorForTag(tag, colors)}><span className="pill-label">#{tag}</span></span>)}
      {capture.due && <span className="capture-pill date-pill"><CalendarDays size={14} />{formatDue(capture.due)}</span>}
      {capture.dueTime && <span className="capture-pill date-pill"><Clock3 size={14} />{capture.dueTime}</span>}
      {capture.priority && <span className="capture-pill priority-pill"><Flag size={14} />{capture.priority}</span>}
      {capture.recurrence && <span className="capture-pill repeat-pill"><Repeat2 size={14} />{recurrenceLabel(capture.recurrence)}</span>}
    </div>
    {!folder && <label>Folder<select value={selected} onChange={event => setSelected(event.target.value)}><option value="">Select a page</option>{pages.map(page => <option key={page.id} value={page.id}>{page.emoji} {page.name}</option>)}</select></label>}
    <p className="capture-hint">Try #tag, #"Folder name", !high, or every Monday.</p>
    <div className="dialog-actions"><button type="button" className="button secondary" onClick={close}>Cancel</button><button className="button primary" disabled={!canSave}><Plus size={16}/> Create task</button></div>
  </form>
}
