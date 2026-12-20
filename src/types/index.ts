export const statuses = ['To Do', 'In Progress', 'Done'] as const
export const priorities = ['Low', 'Medium', 'High', 'Urgent'] as const
export type Status = typeof statuses[number]
export type Priority = typeof priorities[number]
export const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const
export const recurrences = ['', 'daily', 'weekly', ...weekdays] as const
export type Recurrence = typeof recurrences[number]
export type SmartView = keyof typeof import('../components/navigation').primaryViews
export type View = 'board' | 'table' | 'calendar'
export interface Workspace { tags?: string[]; id: string; name: string; demo?: boolean }
export interface Page { favorite?: boolean; id: string; workspaceId: string; parentId: string | null; name: string; emoji: string; description: string; demo?: boolean }
export interface Subtask { id: string; title: string; done: boolean; parentId?: string }
export interface Task { id: string; pageId: string; title: string; status: Status; priority: Priority; due: string; dueTime: string; tags: string[]; notes: string; subtasks: Subtask[]; recurrence: Recurrence; focusedMinutes: number; seriesId?: string; generatedNext?: boolean; demo?: boolean }
export const tagColors = ['emerald', 'blue', 'violet', 'amber', 'rose', 'slate'] as const
export type TagColor = typeof tagColors[number]
export interface Database { version: 1; workspaces: Workspace[]; pages: Page[]; tasks: Task[]; theme: 'dark' | 'light'; tagColors?: Record<string, TagColor>; lastModified?: string }
