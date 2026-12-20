import { useState, type FormEvent } from 'react'
import { ChevronDown, ChevronUp, IndentDecrease, IndentIncrease, Play, Plus, Trash2 } from 'lucide-react'
import Markdown from 'react-markdown'
import { linkPlainUrls, safeNoteUrl } from '../utils/markdown'
import { priorities, recurrences, statuses, type Page, type Subtask, type TagColor, type Task, type Workspace } from '../types'
import { recurrenceLabel } from '../utils/schedule'
import { id } from '../utils/data'
import Dialog from './Dialog'
import TagEditor from './TagEditor'
import { tagKey } from '../utils/tags'
import { breakdownTask } from '../lib/ai'

export default function TaskDrawer({ task, close, update, remove, pages, workspaces, move, focus, knownTags, tagColors, addTag }: {
  task: Task; close: () => void; update: (patch: Partial<Task>) => void; remove: () => void
  knownTags: string[]; tagColors: Record<string, TagColor>; addTag: (name: string, color: TagColor) => void
  pages: Page[]; workspaces: Workspace[]; move: (page: Page) => void; focus: () => void
}) {
  const [preview, setPreview] = useState(false)
  const [subtask, setSubtask] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiMessage, setAiMessage] = useState('')
  async function breakDown() {
    setAiBusy(true); setAiMessage('')
    try {
      const titles = await breakdownTask(task.title, task.notes)
      update({ subtasks: [...task.subtasks, ...titles.map(title => ({ id: id(), title, done: false }))] })
      setAiMessage(titles.length ? 'Subtasks added.' : 'No subtasks were suggested.')
    } catch (error) { setAiMessage(error instanceof Error ? error.message : 'AI request failed.') } finally { setAiBusy(false) }
  }
  function addSubtask(event: FormEvent) {
    event.preventDefault()
    if (!subtask.trim()) return
    update({ subtasks: [...task.subtasks, { id: id(), title: subtask.trim(), done: false }] })
    setSubtask('')
  }
  function place(item: Subtask, anchor: Subtask, parentId: string | undefined, after: boolean) {
    const subtasks = task.subtasks.filter(subtask => subtask.id !== item.id)
    const index = subtasks.findIndex(subtask => subtask.id === anchor.id)
    subtasks.splice(index + Number(after), 0, { ...item, parentId })
    update({ subtasks })
  }
  function checklist(parentId?: string, depth = 0): React.ReactNode {
    const siblings = task.subtasks.filter(item => item.parentId === parentId)
    return siblings.map((item, index) => {
      const previous = siblings[index - 1]
      const next = siblings[index + 1]
      const parent = task.subtasks.find(candidate => candidate.id === item.parentId)
      return <div key={item.id}>
        <div className="check-row subtask-row" style={{ paddingInlineStart: Math.min(depth, 4) * 9 }}>
          <input type="checkbox" checked={item.done} aria-label={'Complete ' + item.title} onChange={event => update({ subtasks: task.subtasks.map(current => current.id === item.id ? { ...current, done: event.target.checked } : current) })} />
          <input aria-label="Subtask name" defaultValue={item.title} onBlur={event => {
            const title = event.target.value.trim() || item.title
            event.target.value = title
            update({ subtasks: task.subtasks.map(current => current.id === item.id ? { ...current, title } : current) })
          }} />
          <div className="subtask-actions">
            <button className="icon" title={'Move ' + item.title + ' up'} disabled={!previous} onClick={() => place(item, previous, parentId, false)}><ChevronUp size={15}/></button>
            <button className="icon" title={'Move ' + item.title + ' down'} disabled={!next} onClick={() => place(item, next, parentId, true)}><ChevronDown size={15}/></button>
            <button className="icon" title={'Indent ' + item.title} disabled={!previous} onClick={() => place(item, previous, previous.id, true)}><IndentIncrease size={15}/></button>
            <button className="icon" title={'Outdent ' + item.title} disabled={!parent} onClick={() => parent && place(item, parent, parent.parentId, true)}><IndentDecrease size={15}/></button>
            <button className="icon" title={'Remove ' + item.title} onClick={() => update({
              subtasks: task.subtasks.filter(current => current.id !== item.id).map(current => current.parentId === item.id ? { ...current, parentId } : current),
            })}><Trash2 size={14}/></button>
          </div>
        </div>
        {checklist(item.id, depth + 1)}
      </div>
    })
  }
  return <Dialog title="Task details" close={close} drawer>
    <input className="task-name" aria-label="Task name" defaultValue={task.title} onChange={event => { if (event.target.value.trim()) update({ title: event.target.value.trim() }) }} onBlur={event => { event.currentTarget.value = task.title }} />
    <div className="properties">
      <label>Status<select value={task.status} onChange={event => update({ status: event.target.value as Task['status'] })}>{statuses.map(status => <option key={status}>{status}</option>)}</select></label>
      <label>Priority<select value={task.priority} onChange={event => update({ priority: event.target.value as Task['priority'] })}>{priorities.map(priority => <option key={priority}>{priority}</option>)}</select></label>
      <label>Due date<input type="date" value={task.due} onChange={event => update({ due: event.target.value })} /></label>
      <label>Due time<input type="time" value={task.dueTime} onChange={event => update({ dueTime: event.target.value })} /></label>
      <label>Folder<select value={task.pageId} onChange={event => {
        const destination = pages.find(page => page.id === event.target.value)
        if (destination) move(destination)
      }}>{workspaces.map(workspace => <optgroup label={workspace.name} key={workspace.id}>{pages.filter(page => page.workspaceId === workspace.id).map(page => <option value={page.id} key={page.id}>{page.emoji} {page.name}</option>)}</optgroup>)}</select></label>
      <label>Repeat<select value={task.recurrence} onChange={event => update({ recurrence: event.target.value as Task['recurrence'] })}>{recurrences.map(rule => <option value={rule} key={rule}>{recurrenceLabel(rule)}</option>)}</select></label>

    </div>
    <TagEditor tags={task.tags} known={knownTags} colors={tagColors} add={addTag}
      remove={name => update({ tags: task.tags.filter(tag => tagKey(tag) !== tagKey(name)) })} />
    <section className="drawer-section"><div className="section-head"><button className="button secondary" onClick={focus}><Play size={15}/> 25m Focus</button><span>{task.focusedMinutes} min focused</span></div></section>
    <section className="drawer-section"><div className="section-head"><h3>Subtasks</h3><button className="button secondary" disabled={aiBusy} onClick={breakDown}>{aiBusy ? '✨ Thinking…' : '✨ Break down with AI'}</button><span>{task.subtasks.filter(item => item.done).length}/{task.subtasks.length} complete</span></div>{aiMessage && <p className="capture-hint" role="status">{aiMessage}</p>}
      {checklist()}
      <form className="check-row" onSubmit={addSubtask}><input aria-label="New checklist item" placeholder="Add a checklist item…" value={subtask} onChange={event => setSubtask(event.target.value)} /><button className="icon" title="Add checklist item"><Plus size={16} /></button></form>
    </section>
    <section className="drawer-section"><div className="section-head"><h3>Notes</h3><button className="button secondary" onClick={() => setPreview(!preview)}>{preview ? 'Edit Markdown' : 'Preview Markdown'}</button></div>
      {preview ? <div className="markdown"><Markdown skipHtml urlTransform={safeNoteUrl} components={{ img: ({ alt }) => <span>{alt}</span> }} remarkPlugins={[linkPlainUrls]}>{task.notes || 'No notes yet.'}</Markdown></div> : <textarea aria-label="Markdown notes" placeholder="Write notes in Markdown…" value={task.notes} onChange={event => update({ notes: event.target.value })} />}
    </section>
    <div className="dialog-actions">{deleting && <button className="button secondary" onClick={() => setDeleting(false)}>Cancel</button>}<button className="button danger" onClick={() => deleting ? remove() : setDeleting(true)}><Trash2 size={15} />{deleting ? 'Confirm deletion' : 'Delete task'}</button></div>
  </Dialog>
}
