import SwipeTask, { type TaskActions } from './SwipeTask'
import { CalendarDays, Check, Clock3, Folder, FolderInput, Play, Repeat2 } from 'lucide-react'
import type { Page, SmartView, Task } from '../types'
import { formatDue } from '../utils/data'
import { recurrenceLabel } from '../utils/schedule'
import type { HoldDrag } from '../hooks/useHoldDrag'

export default function SmartTasks({ view, sections, pages, open, complete, folder, focus, drag, swipe }: {
  view: SmartView; sections: { name: string; tasks: Task[] }[]; pages: Page[]
  open: (task: Task) => void; complete: (task: Task) => void; folder: (task: Task) => void; focus: (task: Task) => void; drag: HoldDrag; swipe: TaskActions
}) {
  const visible = sections.filter(section => section.tasks.length)
  if (!visible.length) return <p className="smart-empty">{view === 'today' ? 'Nothing due today or overdue.' : view === 'upcoming' ? 'No future tasks scheduled.' : view === 'notes' ? 'Add notes to a task to see them here.' : view === 'events' ? 'No dated tasks yet.' : 'No tasks yet.'}</p>
  return <div className="smart-sections">{visible.map(section => <section key={section.name}>
    <h2>{section.name} <span className="count">{section.tasks.length}</span></h2>
    <div className="smart-list">{section.tasks.map(task => {
      const owner = pages.find(page => page.id === task.pageId)
      return <article className="smart-task" key={task.id}
        data-drag-source={drag.active?.item.id === task.id || undefined} {...drag.source({kind:'task', id:task.id, title:task.title})}>
        <SwipeTask task={task} actions={swipe}>
        <div className="task-heading">
          <label className="task-completion" data-no-drag><input type="checkbox" checked={task.status === 'Done'} aria-label={'Complete ' + task.title} onChange={() => complete(task)}/><span aria-hidden="true"><Check size={13}/></span></label>
          <button className="card-title" onClick={() => open(task)}>{task.title}</button>
          <button className="icon task-folder" data-no-drag aria-label={'Move ' + task.title + ' to folder'} onClick={() => folder(task)}><FolderInput size={17}/></button>
        </div>
        {view === 'notes' && <button className="note-excerpt" onClick={() => open(task)}>{task.notes}</button>}
        <div className="capture-pills smart-meta">
          {owner && <span className="capture-pill folder-pill"><Folder size={13}/><span className="pill-label" title={owner.name}>{owner.name}</span></span>}
          {task.due && <span className="capture-pill date-pill"><CalendarDays size={13}/>{formatDue(task.due)}</span>}
          {task.dueTime && <span className="capture-pill date-pill"><Clock3 size={13}/>{task.dueTime}</span>}
          {task.recurrence && <span className="capture-pill repeat-pill"><Repeat2 size={13}/>{recurrenceLabel(task.recurrence)}</span>}
          <button className="button secondary focus-shortcut" data-no-drag aria-label={'Start focus on ' + task.title} onClick={() => focus(task)}><Play size={13}/> 25m</button>
        </div>
        </SwipeTask>
      </article>
    })}</div>
  </section>)}</div>
}
