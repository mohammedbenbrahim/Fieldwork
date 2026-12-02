import { useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import Markdown from 'react-markdown'
import { priorities, statuses, type Task } from '../types'
import { id } from '../utils/data'
import Dialog from './Dialog'
import { getTags } from './TaskViews'

export default function TaskDrawer({ task, close, update, remove }: { task: Task; close: () => void; update: (patch: Partial<Task>) => void; remove: () => void }) {
  const [preview, setPreview] = useState(false)
  const [subtask, setSubtask] = useState('')
  const [deleting, setDeleting] = useState(false)
  function addSubtask(event: FormEvent) {
    event.preventDefault()
    if (!subtask.trim()) return
    update({ subtasks: [...task.subtasks, { id: id(), title: subtask.trim(), done: false }] })
    setSubtask('')
  }
  return <Dialog title="Task details" close={close} drawer>
    <input className="task-name" aria-label="Task name" defaultValue={task.title} onChange={event => { if (event.target.value.trim()) update({ title: event.target.value.trim() }) }} onBlur={event => { event.currentTarget.value = task.title }} />
    <div className="properties">
      <label>Status<select value={task.status} onChange={event => update({ status: event.target.value as Task['status'] })}>{statuses.map(status => <option key={status}>{status}</option>)}</select></label>
      <label>Priority<select value={task.priority} onChange={event => update({ priority: event.target.value as Task['priority'] })}>{priorities.map(priority => <option key={priority}>{priority}</option>)}</select></label>
      <label>Due date<input type="date" value={task.due} onChange={event => update({ due: event.target.value })} /></label>
      <label>Tags<input placeholder="Separate tags with commas" defaultValue={task.tags.join(', ')} onBlur={event => update({ tags: getTags(event.target.value) })} /></label>
    </div>
    <section className="drawer-section"><div className="section-head"><h3>Checklist</h3><span>{task.subtasks.filter(item => item.done).length}/{task.subtasks.length} complete</span></div>
      {task.subtasks.map(item => <div className="check-row" key={item.id}>
        <input type="checkbox" checked={item.done} aria-label={'Complete ' + item.title} onChange={event => update({ subtasks: task.subtasks.map(current => current.id === item.id ? { ...current, done: event.target.checked } : current) })} />
        <input aria-label="Subtask name" defaultValue={item.title} onBlur={event => { const title = event.target.value.trim() || item.title; event.target.value = title; update({ subtasks: task.subtasks.map(current => current.id === item.id ? { ...current, title } : current) }) }} />
        <button className="icon" title={'Remove ' + item.title} onClick={() => update({ subtasks: task.subtasks.filter(current => current.id !== item.id) })}><Trash2 size={14} /></button>
      </div>)}
      <form className="check-row" onSubmit={addSubtask}><input aria-label="New checklist item" placeholder="Add a checklist item…" value={subtask} onChange={event => setSubtask(event.target.value)} /><button className="icon" title="Add checklist item"><Plus size={16} /></button></form>
    </section>
    <section className="drawer-section"><div className="section-head"><h3>Notes</h3><button className="button secondary" onClick={() => setPreview(!preview)}>{preview ? 'Edit Markdown' : 'Preview Markdown'}</button></div>
      {preview ? <div className="markdown"><Markdown>{task.notes || 'No notes yet.'}</Markdown></div> : <textarea aria-label="Markdown notes" placeholder="Write notes in Markdown…" value={task.notes} onChange={event => update({ notes: event.target.value })} />}
    </section>
    <div className="dialog-actions">{deleting && <button className="button secondary" onClick={() => setDeleting(false)}>Cancel</button>}<button className="button danger" onClick={() => deleting ? remove() : setDeleting(true)}><Trash2 size={15} />{deleting ? 'Confirm deletion' : 'Delete task'}</button></div>
  </Dialog>
}
