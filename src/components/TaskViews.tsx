import { useState, type DragEvent } from 'react'
import { CalendarDays, Check, ChevronLeft, ChevronRight, CircleCheck, GripVertical, Plus, SignalHigh } from 'lucide-react'
import { priorities, statuses, type Status, type Task, type View } from '../types'
import { dateKey, formatDue } from '../utils/data'

export const statusClass = (status: Status) => ['todo', 'progress', 'review', 'done'][statuses.indexOf(status)]
export const tagClass = (tag: string) => ['Design', 'Engineering', 'Research', 'Content'].includes(tag) ? tag.toLowerCase() : 'generic'
export const getTags = (input: string) => [...new Set(input.split(',').map(tag => tag.trim()).filter(Boolean))]
export function Tags({ tags }: { tags: string[] }) {
  return <div className="tags">{tags.map(tag => <span className={'tag ' + tagClass(tag)} key={tag}>{tag}</span>)}</div>
}

interface Props {
  tasks: Task[]
  view: View
  open: (task: Task) => void
  add: (status?: Status, due?: string) => void
  update: (id: string, patch: Partial<Task>) => void
  move: (id: string, status: Status, anchor?: string, after?: boolean) => void
}
export default function TaskViews({ tasks, view, open, add, update, move }: Props) {
  const [drag, setDrag] = useState('')
  const [target, setTarget] = useState('')
  const [month, setMonth] = useState(() => new Date())
  function drop(event: DragEvent, status: Status, anchor?: string) {
    event.preventDefault()
    event.stopPropagation()
    const dragged = event.dataTransfer.getData('text/plain')
    const bounds = event.currentTarget.getBoundingClientRect()
    if (tasks.some(task => task.id === dragged)) move(dragged, status, anchor, event.clientY > bounds.top + bounds.height / 2)
    setDrag('')
    setTarget('')
  }
  function dragSource(task: Task) {
    return {
      draggable: true,
      onDragStart: (event: DragEvent) => {
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('text/plain', task.id)
        setDrag(task.id)
      },
      onDragEnd: () => { setDrag(''); setTarget('') },
    }
  }
  function dragTarget(status: Status, key: string, anchor?: string) {
    return {
      onDragOver: (event: DragEvent) => {
        if (!drag || drag === anchor) return
        event.preventDefault()
        event.stopPropagation()
        event.dataTransfer.dropEffect = 'move'
        setTarget(key)
      },
      onDrop: (event: DragEvent) => drop(event, status, anchor),
    }
  }
  if (view === 'board') return <div className="board">{statuses.map(status => {
    const cards = tasks.filter(task => task.status === status)
    return <section className={'lane ' + (target === status ? 'drop-target' : '')} key={status} aria-label={status} {...dragTarget(status, status)}>
      <header className="lane-header"><h2 className={'status-pill ' + statusClass(status)}><span className={'status-dot ' + statusClass(status)} />{status}</h2><span className="count">{cards.length}</span><button className="icon lane-plus" title={'Add task in ' + status} onClick={() => add(status)}><Plus size={16} /></button></header>
      <div className="cards">{cards.map(task => {
        const done = task.subtasks.filter(subtask => subtask.done).length
        return <article key={task.id} className={'task-card ' + (task.status === 'Done' ? 'is-complete ' : '') + (drag === task.id ? 'dragging ' : '') + (target === task.id ? 'drop-target' : '')} {...dragSource(task)} {...dragTarget(status, task.id, task.id)}>
          <button className="card-title" onClick={() => open(task)}>{task.title}</button>
          <Tags tags={task.tags} />
          <footer className="card-meta"><span className={'priority ' + task.priority.toLowerCase()}><SignalHigh size={14} />{task.priority}</span>
            {task.due && <span className="date-badge"><CalendarDays size={13} />{formatDue(task.due)}</span>}
            {!!task.subtasks.length && <span title="Checklist progress"><CircleCheck size={13} />{done}/{task.subtasks.length}</span>}
          </footer>
        </article>
      })}</div>
      <button className="add-lane" onClick={() => add(status)}><Plus size={15} /> Add task</button>
    </section>
  })}</div>

  if (view === 'table') return <div className="table-scroll"><table><thead><tr><th aria-label="Reorder" /><th>Task name</th><th>Status</th><th>Priority</th><th>Due date</th><th>Tags</th></tr></thead>
    <tbody>{tasks.map(task => <tr key={task.id} className={target === task.id ? 'drop-target' : ''} {...dragTarget(tasks.find(item => item.id === drag)?.status ?? task.status, task.id, task.id)}>
      <td><span className="grip" title="Drag to reorder" {...dragSource(task)}><GripVertical size={17} /></span></td>
      <td><button className="card-title" onClick={() => open(task)}>{task.title}</button></td>
      <td data-label="Status"><select className={'status-select ' + statusClass(task.status)} aria-label={'Status for ' + task.title} value={task.status} onChange={event => update(task.id, { status: event.target.value as Status })}>{statuses.map(status => <option key={status}>{status}</option>)}</select></td>
      <td data-label="Priority"><select aria-label={'Priority for ' + task.title} value={task.priority} onChange={event => update(task.id, { priority: event.target.value as Task['priority'] })}>{priorities.map(priority => <option key={priority}>{priority}</option>)}</select></td>
      <td data-label="Due date"><input aria-label={'Due date for ' + task.title} type="date" value={task.due} onChange={event => update(task.id, { due: event.target.value })} /></td>
      <td data-label="Tags"><input aria-label={'Tags for ' + task.title} key={task.tags.join(', ')} defaultValue={task.tags.join(', ')} placeholder="Add tags" onBlur={event => update(task.id, { tags: getTags(event.target.value) })} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }} /></td>
    </tr>)}</tbody></table><button className="add-lane" onClick={() => add()}><Plus size={16} /> Add task</button></div>

  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const offset = (first.getDay() + 6) % 7
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const dates = Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, index) => new Date(first.getFullYear(), first.getMonth(), index - offset + 1))
  const shift = (delta: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1))
  return <section className="calendar"><header><h2>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2><div className="flex items-center gap-1">
    <button className="button secondary" onClick={() => setMonth(new Date())}>Today</button><button className="icon" title="Previous month" onClick={() => shift(-1)}><ChevronLeft size={17} /></button><button className="icon" title="Next month" onClick={() => shift(1)}><ChevronRight size={17} /></button>
  </div></header><div className="calendar-grid">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => <div className="weekday" key={day}>{day}</div>)}{dates.map(date => {
    const key = dateKey(date)
    return <div className={'day ' + (date.getMonth() === month.getMonth() ? '' : 'outside')} key={key}>
      <div className="day-head"><span className={key === dateKey(new Date()) ? 'today' : ''}>{date.getDate()}</span><button className="icon" title={'Add task for ' + key} onClick={() => add('To Do', key)}><Plus size={13} /></button></div>
      {tasks.filter(task => task.due === key).map(task => <button className="calendar-task" title={task.title} key={task.id} onClick={() => open(task)}>{task.status === 'Done' ? <Check size={12} /> : <span className={'status-dot ' + statusClass(task.status)} />}<span>{task.title}</span></button>)}
    </div>
  })}</div></section>
}
