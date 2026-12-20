import { validTagColor } from './tags'
import { priorities, recurrences, statuses, type Database, type Page, type Status, type Task } from '../types'

const defaultWorkspaceName = 'Fieldwork'

export const id = () => crypto.randomUUID()
export function dateKey(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}
export const formatDue = (due: string) => new Date(due + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
export const newTask = (pageId: string, title: string, status: Status): Task => ({
  id: id(), pageId, title, status, priority: 'Medium', due: '', dueTime: '', tags: [], notes: '', subtasks: [], recurrence: '', focusedMinutes: 0,
})
export const newPage = (workspaceId: string, name: string, parentId: string | null = null): Page => ({
  id: id(), workspaceId, name, emoji: '📄', parentId, description: '',
})

export function demoData(): Database {
  const pages = [
    { ...newPage('studio', 'Product roadmap'), id: 'roadmap', emoji: '🗂️', description: 'Plan, track, and ship what matters for the next release.' },
    { ...newPage('studio', 'Design system'), id: 'design', emoji: '🎨' },
    { ...newPage('studio', 'Research notes', 'design'), id: 'research', emoji: '🔎' },
    { ...newPage('studio', 'Team operations'), id: 'operations', emoji: '⚙️' },
    { ...newPage('personal', 'Weekend projects'), id: 'weekend', emoji: '🌿' },
  ]
  const tasks: Task[] = []
  function add(pageId: string, title: string, status: Status, priority: Task['priority'], tag: string, offset: number, notes = '', checklist: string[] = []) {
    const due = new Date()
    due.setDate(due.getDate() + offset)
    tasks.push({ ...newTask(pageId, title, status), priority, due: dateKey(due), tags: [tag], notes, demo: true,
      subtasks: checklist.map((title, index) => ({ id: id(), title, done: index === 0 })),
    })
  }
  add('roadmap', 'Map the onboarding journey', 'To Do', 'High', 'Research', 4, 'Document the first five minutes of a new customer’s experience.', ['Review interview notes', 'Sketch the current flow', 'Identify drop-off points'])
  add('roadmap', 'Write empty-state copy', 'To Do', 'Medium', 'Content', 7)
  add('roadmap', 'Audit workspace permissions', 'To Do', 'Low', 'Engineering', 10)
  add('roadmap', 'Build the activity feed', 'In Progress', 'High', 'Engineering', 2, '## Scope\n- Group by day\n- Include task and comment events', ['Define events', 'Connect the feed', 'Add loading states'])
  add('roadmap', 'Refine project templates', 'In Progress', 'Medium', 'Design', 5)
  add('roadmap', 'Review calendar interactions', 'In Progress', 'Urgent', 'Design', 1, 'Check keyboard focus, date picker behavior, and mobile layouts.', ['Test the month grid', 'Review date picker'])
  add('roadmap', 'Polish release notes', 'In Progress', 'Low', 'Content', 3)
  add('roadmap', 'Ship the navigation refresh', 'Done', 'High', 'Design', -1)
  add('roadmap', 'Set up error monitoring', 'Done', 'Medium', 'Engineering', -3)
  add('design', 'Document button variants', 'In Progress', 'Medium', 'Design', 6)
  add('research', 'Summarize discovery interviews', 'To Do', 'High', 'Research', 8)
  add('operations', 'Prepare the weekly agenda', 'To Do', 'Medium', 'Team', 3)
  add('weekend', 'Plan a balcony herb garden', 'To Do', 'Low', 'Home', 5)
  return { version: 1, theme: 'dark', workspaces: [{ id: 'studio', name: defaultWorkspaceName, demo: true }, { id: 'personal', name: 'Personal', demo: true }], pages: pages.map(page => ({ ...page, demo: true })), tasks }
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
const string = (value: unknown): value is string => typeof value === 'string'
const rows = (value: unknown): value is Record<string, unknown>[] => Array.isArray(value) && value.every(record)
const identity = (value: Record<string, unknown>) => string(value.id) && value.id.length > 0 && value.id.length <= 160 && !/[\x00-\x1f]/.test(value.id)
const unique = (values: Record<string, unknown>[]) => new Set(values.map(value => value.id)).size === values.length

export const backupLimit = 8_000_000
export function parseBackup(raw: string): Database {
  if (raw.length > backupLimit) throw new Error('Backup exceeds the size limit.')
  const data: unknown = JSON.parse(raw, (key, value) => {
    if (['__proto__', 'prototype', 'constructor'].includes(key)) throw new Error('Invalid backup key.')
    return value
  })
  if (!record(data) || data.version !== 1 || (data.theme !== 'dark' && data.theme !== 'light') ||
    !rows(data.workspaces) || !rows(data.pages) || !rows(data.tasks)) throw new Error('Choose a valid Fieldwork backup.')
  if (data.tagColors !== undefined && (!record(data.tagColors) ||
    !Object.entries(data.tagColors).every(([name, color]) => name.length > 0 && name.length <= 40 && validTagColor(color)))) {
    throw new Error('The backup contains invalid tag colors.')
  }
  const { workspaces, pages } = data
  const tasks = data.tasks.map<Record<string, unknown>>(task => ({
    ...task,
    status: task.status === 'In Review' ? 'In Progress' : task.status ?? 'To Do',
    notes: task.notes ?? '',
    subtasks: task.subtasks ?? [],
    dueTime: task.dueTime ?? '',
    recurrence: task.recurrence ?? '',
    focusedMinutes: task.focusedMinutes ?? 0,
  }))
  const workspaceIds = new Set(workspaces.map(workspace => workspace.id))
  const pageMap = new Map(pages.map(page => [page.id, page]))
  if (!workspaces.length || ![workspaces, pages, tasks].every(unique) ||
    ![...workspaces, ...pages, ...tasks].every(row => identity(row) && (row.demo === undefined || typeof row.demo === 'boolean')) ||
    !workspaces.every(workspace => string(workspace.name) && workspace.name.trim() && (workspace.tags === undefined || (Array.isArray(workspace.tags) && workspace.tags.every(tag => string(tag) && tag.length <= 40)))) ||
    !pages.every(page => workspaceIds.has(page.workspaceId) && (page.favorite === undefined || typeof page.favorite === 'boolean') && string(page.name) && page.name.trim() &&
      string(page.emoji) && string(page.description) && (page.parentId === null || (string(page.parentId) && pageMap.get(page.parentId)?.workspaceId === page.workspaceId))) ||
    !tasks.every(task => pageMap.has(task.pageId) && string(task.title) && task.title.trim() &&
      statuses.some(status => status === task.status) && priorities.some(priority => priority === task.priority) &&
      string(task.due) && (task.due === '' || validDate(task.due)) &&
      Array.isArray(task.tags) && task.tags.every(string) && string(task.notes) &&
      string(task.dueTime) && (task.dueTime === '' || /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(task.dueTime)) &&
      recurrences.some(rule => rule === task.recurrence) &&
      typeof task.focusedMinutes === 'number' && Number.isSafeInteger(task.focusedMinutes) && task.focusedMinutes >= 0 &&
      (task.seriesId === undefined || (string(task.seriesId) && task.seriesId.length > 0)) &&
      (task.generatedNext === undefined || typeof task.generatedNext === 'boolean') &&
      rows(task.subtasks) && unique(task.subtasks) && task.subtasks.every(subtask => identity(subtask) && string(subtask.title) && typeof subtask.done === 'boolean' &&
        (subtask.parentId === undefined || string(subtask.parentId))))) {
    throw new Error('The backup contains invalid workspace records.')
  }
  for (const page of pages) {
    const seen = new Set([page.id])
    let parentId = page.parentId
    while (parentId !== null) {
      if (seen.size >= 64 || seen.has(parentId)) throw new Error('The backup contains a page hierarchy loop.')
      seen.add(parentId)
      parentId = pageMap.get(parentId)?.parentId ?? null
    }
  }
  for (const task of tasks) {
    const subtasks = task.subtasks as Record<string, unknown>[]
    const byId = new Map(subtasks.map(subtask => [subtask.id, subtask]))
    for (const subtask of subtasks) {
      const seen = new Set([subtask.id])
      let parentId = subtask.parentId
      while (parentId !== undefined) {
        const parent = byId.get(parentId)
        if (!parent || seen.size >= 64 || seen.has(parentId)) throw new Error('The backup contains an invalid subtask hierarchy.')
        seen.add(parentId)
        parentId = parent.parentId
      }
    }
  }
  const restoredWorkspaces = workspaces.map(workspace =>
    workspace.id === 'studio' && workspace.demo && workspace.name === 'Studio North'
      ? { ...workspace, name: defaultWorkspaceName }
      : workspace
  )
  return { ...data, workspaces: restoredWorkspaces, tasks } as unknown as Database
}

function validDate(value: string) {
  const date = new Date(value + 'T12:00:00')
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && dateKey(date) === value
}

export function clearDemo(data: Database): Database {
  const tasks = data.tasks.filter(task => !task.demo)
  const pages = data.pages.filter(page => !page.demo || tasks.some(task => task.pageId === page.id))
  const pageIds = new Set(pages.map(page => page.id))
  const workspaces = data.workspaces.filter(workspace => !workspace.demo || pages.some(page => page.workspaceId === workspace.id))
  return { ...data, tasks, pages: pages.map(page => ({ ...page, demo: false, parentId: page.parentId && pageIds.has(page.parentId) ? page.parentId : null })),
    workspaces: workspaces.length ? workspaces.map(workspace => ({ ...workspace, demo: false })) : [{ id: id(), name: defaultWorkspaceName }],
  }
}

export function moveTask(tasks: Task[], taskId: string, anchor?: string, after = false) {
  const task = tasks.find(item => item.id === taskId)
  if (!task || anchor === taskId) return tasks
  const remaining = tasks.filter(item => item.id !== taskId)
  const index = remaining.findIndex(item => item.id === anchor)
  remaining.splice(index < 0 ? remaining.length : index + Number(after), 0, task)
  return remaining
}
