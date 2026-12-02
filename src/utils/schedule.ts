import { weekdays, type Page, type Priority, type Recurrence, type Task } from '../types'
import { dateKey } from './data'

export function plusDays(date: Date, count: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + count)
  return next
}

export function recurrenceLabel(rule: Recurrence) {
  if (!rule) return 'Does not repeat'
  if (rule === 'daily') return 'Every day'
  if (rule === 'weekly') return 'Every week'
  return 'Every ' + rule[0].toUpperCase() + rule.slice(1)
}

export function initialDue(rule: Recurrence, now: Date) {
  const weekday = weekdays.findIndex(day => day === rule)
  return dateKey(plusDays(now, weekday < 0 ? 0 : (weekday - now.getDay() + 7) % 7))
}

export function patchTasks(tasks: Task[], taskId: string, patch: Partial<Task>, now = new Date()): Task[] {
  const previous = tasks.find(task => task.id === taskId)
  if (!previous) return tasks
  const updated = { ...previous, ...patch }
  if (patch.recurrence && !updated.due) updated.due = initialDue(patch.recurrence, now)
  if (previous.status === 'Done' || updated.status !== 'Done' || !updated.recurrence || updated.generatedNext) {
    return tasks.map(task => task.id === taskId ? updated : task)
  }

  const scheduled = new Date((updated.due || initialDue(updated.recurrence, now)) + 'T12:00:00')
  const base = dateKey(scheduled) > dateKey(now) ? scheduled : now
  const weekday = weekdays.findIndex(day => day === updated.recurrence)
  const offset = updated.recurrence === 'daily' ? 1 : weekday < 0 ? 7 : ((weekday - base.getDay() + 7) % 7 || 7)
  const due = dateKey(plusDays(base, offset))
  const seriesId = updated.seriesId ?? updated.id
  const nextId = 'repeat:' + seriesId + ':' + due
  const result = tasks.map(task => task.id === taskId ? { ...updated, generatedNext: true } : task)
  if (result.some(task => task.id === nextId)) return result
  return [...result, {
    ...updated, id: nextId, seriesId, due, status: 'To Do', generatedNext: false, focusedMinutes: 0,
    subtasks: updated.subtasks.map(subtask => ({ ...subtask, done: false })),
  }]
}

export function smartGroups(tasks: Task[], now: Date) {
  const today = dateKey(now)
  const tomorrow = dateKey(plusDays(now, 1))
  const weekEnd = dateKey(plusDays(now, (7 - now.getDay()) % 7))
  const scheduled = tasks.filter(task => task.due && task.status !== 'Done')
    .sort((a, b) => a.due.localeCompare(b.due) || (a.dueTime || '24:00').localeCompare(b.dueTime || '24:00'))
  return {
    today: scheduled.filter(task => task.due <= today),
    upcoming: [
      { name: 'Tomorrow', tasks: scheduled.filter(task => task.due === tomorrow) },
      { name: 'This Week', tasks: scheduled.filter(task => task.due > tomorrow && task.due <= weekEnd) },
      { name: 'Later', tasks: scheduled.filter(task => task.due > tomorrow && task.due > weekEnd) },
    ],
  }
}

const priorityNames = { high: 'High', med: 'Medium', low: 'Low' } as const
const folderPattern = /(^|\s)#(?:"([^"]+)"|([^\s#"!]+))/g

export interface Capture {
  title: string
  pageId: string
  due: string
  dueTime: string
  priority?: Priority
  recurrence: Recurrence
  invalidFolder: boolean
}

export function parseCapture(input: string, pages: Page[], now: Date, fallbackPage: string, fallbackDue = ''): Capture {
  let due = fallbackDue
  let dueTime = ''
  let recurrence: Recurrence = ''
  let priority: Priority | undefined
  let pageId = fallbackPage
  let invalidFolder = false
  let title = input.replace(folderPattern, (token, _prefix, quoted: string | undefined, plain: string | undefined) => {
    const name = (quoted ?? plain ?? '').toLowerCase()
    const matches = pages.filter(page => page.name.toLowerCase() === name)
    const page = matches.length === 1 ? matches[0] : matches.find(item => item.id === fallbackPage)
    if (!page) { invalidFolder = true; return token }
    pageId = page.id
    return ' '
  })
  title = title.replace(/\bevery (day|week|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/gi, (_, value: string) => {
    const rule = value.toLowerCase()
    recurrence = rule === 'day' ? 'daily' : rule === 'week' ? 'weekly' : rule as Recurrence
    return ' '
  })
  title = title.replace(/\b(next (sunday|monday|tuesday|wednesday|thursday|friday|saturday)|today|tomorrow)\b/gi, (_, value: string, day?: string) => {
    const delta = day ? ((weekdays.findIndex(item => item === day.toLowerCase()) - now.getDay() + 7) % 7 || 7)
      : Number(value.toLowerCase() === 'tomorrow')
    due = dateKey(plusDays(now, delta))
    return ' '
  })
  title = title.replace(/\b(?:at\s+([01]?\d|2[0-3]):([0-5]\d)|(at\s+)?(1[0-2]|[1-9])(?::([0-5]\d))?\s*(am|pm))\b/gi,
    (_, hour24?: string, minutes24?: string, _at?: string, hour12?: string, minutes12?: string, period?: string) => {
      const hour = hour24 ? Number(hour24) : Number(hour12) % 12 + (period?.toLowerCase() === 'pm' ? 12 : 0)
      dueTime = String(hour).padStart(2, '0') + ':' + (minutes24 ?? minutes12 ?? '00')
      return ' '
    })
  title = title.replace(/(^|\s)!(high|med|low)\b/gi, (_, _prefix, value: string) => {
    priority = priorityNames[value.toLowerCase() as keyof typeof priorityNames]
    return ' '
  })
  if (!due && recurrence) due = initialDue(recurrence, now)
  if (!due && dueTime) due = dateKey(now)
  return { title: title.trim().replace(/\s{2,}/g, ' '), due, dueTime, priority, recurrence, pageId, invalidFolder }
}
