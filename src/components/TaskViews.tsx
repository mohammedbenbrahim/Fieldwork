import InlineTask from './InlineTask'
import { memo, useMemo, useState, type KeyboardEvent } from 'react'
import SwipeTask, { type TaskActions } from './SwipeTask'
import { CalendarDays, Check, ChevronLeft, ChevronRight, CircleCheck, FolderInput, GripVertical, Play, Plus, SignalHigh } from 'lucide-react'
import { priorities, statuses, type Priority, type Status, type TagColor, type Task, type View } from '../types'
import type { HoldDrag } from '../hooks/useHoldDrag'
import { colorForTag, uniqueTags } from '../utils/tags'
import { dateKey, formatDue } from '../utils/data'

export const statusClass = (status: Status) => ['todo', 'progress', 'done'][statuses.indexOf(status)]
function Tags({ tags, colors, filter }: { tags: string[]; colors: Record<string, TagColor>; filter: (tag: string) => void }) {
  return <div className="tags">{uniqueTags(tags).map(tag =>
    <button className="tag board-tag" data-color={colorForTag(tag, colors)} data-no-drag aria-label={'Filter by tag ' + tag} key={tag} onClick={() => filter(tag)}>
      <span className="pill-label" title={tag}>{tag}</span>
    </button>)}</div>
}

interface Props {
  today: string
  runningTaskId?: string
  filtering: boolean
  tasks: Task[]
  view: View
  open: (task: Task) => void
  add: (status?: Status, due?: string) => void
  update: (id: string, patch: Partial<Task>) => void
  drag: HoldDrag
  folder: (task: Task) => void
  focus: (task: Task) => void
  swipe: TaskActions
  tagColors: Record<string, TagColor>
  knownTags: string[]
  filterTag: (tag: string) => void
  addInline: (title: string, status: Status, tags: string[], priority: Priority) => void
}
function TaskViews({ today, runningTaskId, filtering, tasks, view, open, add, update, drag, folder, focus, swipe, tagColors, knownTags, filterTag, addInline }: Props) {
  const [announcement, announce] = useState('')
  const [month, setMonth] = useState(() => new Date())
  const [inlineRequest, setInlineRequest] = useState<Partial<Record<Status, number>>>({})
  const target = drag.active?.target
  const cardsByStatus = useMemo(() => statuses.reduce<Record<Status, Task[]>>((groups, status) => { groups[status] = tasks.filter(task => task.status === status); return groups }, { 'To Do': [], 'In Progress': [], Done: [] }), [tasks])
  function taskDrag(task: Task) {
    return {
      'data-drop-id': task.id,
      'data-drop-zone': 'task',
      'data-drop-position': target?.zone === 'task' && target.id === task.id ? target.position : undefined,
      'data-drag-source': drag.active?.item.kind === 'task' && drag.active.item.id === task.id || undefined,
      ...drag.source({ kind: 'task', id: task.id, title: task.title }),
    }
  }

  function completion(task: Task) {
    return <label className="task-completion" data-no-drag>
      <input type="checkbox" checked={task.status === 'Done'} aria-label={'Complete ' + task.title}
        onChange={event => update(task.id, { status: event.target.checked ? 'Done' : 'To Do' })} />
      <span aria-hidden="true"><Check size={13} /></span>
    </label>
  }
  function focusButton(task: Task) {
    return <button className="button secondary focus-shortcut" data-running={runningTaskId === task.id || undefined} data-no-drag aria-label={'Start focus on ' + task.title} onClick={() => focus(task)}><Play size={13}/> 25m</button>
  }
  function moveButton(task: Task) {
    return <button className="icon task-folder" data-no-drag title="Move to folder" aria-label={'Move ' + task.title + ' to folder'} onClick={() => folder(task)}><FolderInput size={17} /></button>
  }

  function moveWithKeys(event: KeyboardEvent, task: Task, cards: Task[]) {
    if (!event.altKey || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    const forward = event.key === 'ArrowDown' || event.key === 'ArrowRight'
    const step = forward ? 1 : -1
    const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight'
    const next = horizontal ? statuses[statuses.indexOf(task.status) + step] : task.status
    const index = cards.indexOf(task) + step
    const anchor = cards[index]
    if (!next || (!horizontal && !anchor)) return
    drag.keyboardMove({ kind: 'task', id: task.id, title: task.title }, horizontal
      ? { zone: 'lane', id: next, position: 'inside' }
      : { zone: 'task', id: anchor.id, position: forward ? 'after' : 'before' })
    announce(task.title + ' moved to ' + next + ', position ' + (horizontal ? tasks.filter(t => t.status === next).length + 1 : index + 1))
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.board [data-drop-id="' + CSS.escape(task.id) + '"] .card-title')?.focus())
  }

  if (view === 'board') return <div className="board"><span className="sr-only" role="status">{announcement}</span>{statuses.map(status => {
    const cards = cardsByStatus[status]
    const highlighted = target?.zone === 'lane' ? target.id === status : target?.zone === 'task' && cards.some(card => card.id === target.id)
    return <section className={'lane ' + (highlighted ? 'drop-target' : '')} key={status} aria-label={status} data-drop-zone="lane" data-drop-id={status}>
      <header className="lane-header"><h2 className={'status-pill ' + statusClass(status)}><span className={'status-dot ' + statusClass(status)} />{status}</h2><span className="count">{cards.length}</span><button className="icon lane-plus" data-no-drag title={'Add task in ' + status} onClick={() => setInlineRequest(requests => ({ ...requests, [status]: (requests[status] ?? 0) + 1 }))}><Plus size={16} /></button></header>
      <div className="cards">{cards.map(task => {
        const done = task.subtasks.filter(subtask => subtask.done).length
        return <article key={task.id} className={'task-card' + (task.status === 'Done' ? ' is-complete' : '')} {...taskDrag(task)}>
          <SwipeTask task={task} actions={swipe}>
          <div className="task-heading">{completion(task)}<button className="card-title" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight"
            title="Alt + arrow keys to move or reorder" onKeyDown={event => moveWithKeys(event, task, cards)} onClick={() => open(task)}>{task.title}</button>{moveButton(task)}</div>
          <Tags tags={task.tags} colors={tagColors} filter={filterTag} />
          <footer className="card-meta"><span className={'priority ' + task.priority.toLowerCase()}><SignalHigh size={14} />{task.priority}</span>
            {task.due && <span className="date-badge" data-overdue={task.status !== 'Done' && task.due < today || undefined}><CalendarDays size={13} />{formatDue(task.due)}{task.dueTime && ' · ' + task.dueTime}</span>}
            {!!task.subtasks.length && <span title="Checklist progress"><CircleCheck size={13} />{done}/{task.subtasks.length}</span>}
            {focusButton(task)}
          </footer>
          </SwipeTask>
        </article>
      })}</div>
      {!cards.length && <div className="lane-empty">
        <strong>{filtering ? 'No matching tasks' : 'No tasks yet'}</strong>
        <span>{filtering ? 'Try changing your filters' : 'Drag a task here or select + Add task'}</span>
      </div>}
      <InlineTask request={inlineRequest[status]} status={status} known={knownTags} colors={tagColors} add={addInline} />
    </section>
  })}</div>

  if (view === 'table' && !tasks.length) return <div className="table-scroll list-empty-state">
    <div className="lane-empty"><strong>{filtering ? 'No matching tasks' : 'No tasks yet'}</strong><span>{filtering ? 'Try changing your filters' : 'Tap + Add task to get started'}</span></div>
    <InlineTask status="To Do" known={knownTags} colors={tagColors} add={addInline} extraClass="list-add" />
  </div>
  if (view === 'table') return <div className="table-scroll"><table><thead><tr><th aria-label="Reorder" /><th>Task name</th><th>Status</th><th>Priority</th><th>Due date</th><th>Tags</th></tr></thead>
    <tbody>{tasks.map(task => <tr key={task.id} {...taskDrag(task)}>
      <td><span className="grip" title="Hold to reorder"><GripVertical size={17} /></span></td>
      <td><SwipeTask task={task} actions={swipe}><div className="task-heading">{completion(task)}<button className="card-title" onClick={() => open(task)}>{task.title}</button>{moveButton(task)}</div><div className="table-focus">{focusButton(task)}{task.subtasks.length > 0 && <span>{task.subtasks.filter(item => item.done).length}/{task.subtasks.length} subtasks</span>}</div></SwipeTask></td>
      <td data-label="Status"><select className={'status-select ' + statusClass(task.status)} aria-label={'Status for ' + task.title} value={task.status} onChange={event => update(task.id, { status: event.target.value as Status })}>{statuses.map(status => <option key={status}>{status}</option>)}</select></td>
      <td data-label="Priority"><select aria-label={'Priority for ' + task.title} value={task.priority} onChange={event => update(task.id, { priority: event.target.value as Task['priority'] })}>{priorities.map(priority => <option key={priority}>{priority}</option>)}</select></td>
      <td data-label="Due date"><input aria-label={'Due date for ' + task.title} type="date" value={task.due} onChange={event => update(task.id, { due: event.target.value })} /></td>
      <td data-label="Tags"><input aria-label={'Tags for ' + task.title} key={task.tags.join(', ')} defaultValue={task.tags.join(', ')} placeholder="Add tags" onBlur={event => update(task.id, { tags: uniqueTags(event.target.value.split(',')) })} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }} /></td>
    </tr>)}</tbody></table><InlineTask status="To Do" known={knownTags} colors={tagColors} add={addInline} extraClass="list-add" /></div>

  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const offset = (first.getDay() + 6) % 7
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const dates = Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, index) => new Date(first.getFullYear(), first.getMonth(), index - offset + 1))
  const shift = (delta: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1))
  const unscheduled = tasks.filter(task => !task.due)
  function calendarTask(task: Task) {
    return <button className="calendar-task" title={task.title} key={task.id}
      data-drag-source={drag.active?.item.id === task.id || undefined}
      {...drag.source({ kind: 'task', id: task.id, title: task.title })} onClick={() => open(task)}>
      {task.status === 'Done' ? <Check size={12} /> : <span className={'status-dot ' + statusClass(task.status)} />}<span>{task.title}</span>
    </button>
  }
  return <section className="calendar"><header><h2>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2><div className="flex items-center gap-1">
    <button className="button secondary" onClick={() => setMonth(new Date())}>Today</button><button className="icon" title="Previous month" onClick={() => shift(-1)}><ChevronLeft size={17} /></button><button className="icon" title="Next month" onClick={() => shift(1)}><ChevronRight size={17} /></button>
  </div></header>
    {unscheduled.length > 0 && <section className="calendar-unscheduled"><h3>Unscheduled</h3><div>{unscheduled.map(calendarTask)}</div></section>}
    <div className="calendar-grid">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => <div className="weekday" key={day}>{day}</div>)}{dates.map(date => {
    const key = dateKey(date)
    return <div className={'day ' + (date.getMonth() === month.getMonth() ? '' : 'outside')} key={key}
      data-drop-zone="date" data-drop-id={key} data-drop-position={target?.zone === 'date' && target.id === key ? 'inside' : undefined}>
      <div className="day-head"><span className={key === dateKey(new Date()) ? 'today' : ''}>{date.getDate()}</span><button className="icon" title={'Add task for ' + key} onClick={() => add('To Do', key)}><Plus size={13} /></button></div>
      {tasks.filter(task => task.due === key).map(calendarTask)}
    </div>
  })}</div>
  </section>
}

export default memo(TaskViews)
