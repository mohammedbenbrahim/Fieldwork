import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { CalendarDays, ChevronRight, Columns3, Download, Ellipsis, FolderOpen, List, Menu, PanelLeft, Plus, Search, Settings, Sunrise, Upload } from 'lucide-react'
import EmojiPicker from './components/EmojiPicker'
import PageSubtitle from './components/PageSubtitle'
import { tagName, tagKey, uniqueTags } from './utils/tags'
import FocusPill from './components/FocusPill'
import QuickCapture from './components/QuickCapture'
import SmartTasks from './components/SmartTasks'
import { useFocusTimer } from './hooks/useFocusTimer'
import { patchTasks, smartGroups, type Capture } from './utils/schedule'
import AccountSettings from './components/AccountSettings'
import CloudSettings from './components/CloudSettings'
import InstallSettings, { InstallBanner, useInstallPrompt } from './components/InstallSettings'
import { useCloudSync } from './hooks/useCloudSync'
import FolderPicker from './components/FolderPicker'
import { useHoldDrag } from './hooks/useHoldDrag'
import { canMovePage, reorderPage } from './utils/pageOrder'
import Dialog from './components/Dialog'
import { useBoardMotion } from './hooks/useBoardMotion'
import { useSidebarMotion } from './hooks/useSidebarMotion'
import { primaryViews } from './components/navigation'
import Sidebar from './components/Sidebar'
import TaskDrawer from './components/TaskDrawer'
import TaskViews from './components/TaskViews'
import Assistant from './components/Assistant'
import { useDatabase } from './hooks/useDatabase'
import { tagColors as colorOptions, statuses, type Database, type Page, type Priority, type SmartView, type Status, type TagColor, type Task, type View, type Workspace } from './types'
import { backupLimit, clearDemo, dateKey, id, moveTask, newPage, newTask, parseBackup } from './utils/data'
import { supabase } from './lib/supabase'

type Overlay = 'new-tag' | 'search' | 'settings' | 'account' | 'new-task' | 'new-page' | 'edit-page' | 'new-workspace' | 'rename-workspace' | 'delete-workspace' | 'page-icon' | null
const views = [{ id: 'table', name: 'List', Icon: List }, { id: 'board', name: 'Board', Icon: Columns3 }, { id: 'calendar', name: 'Calendar', Icon: CalendarDays }] as const

const quickFilters = [{ id: 'priority', label: 'High Priority' }, { id: 'overdue', label: 'Overdue' }, { id: 'subtasks', label: 'Subtasks' }] as const
type QuickFilter = typeof quickFilters[number]['id']
const emptyTagColors: Record<string, TagColor> = {}

function readSmartView(): SmartView | null {
  const view = new URLSearchParams(location.search).get('smart')
  return view && Object.hasOwn(primaryViews, view) ? view as SmartView : null
}

export default function App() {
  const { database, setDatabase, commitMove, warning } = useDatabase()
  const sync = useCloudSync(database, setDatabase, !warning)
  const install = useInstallPrompt()
  const [authUser, setAuthUser] = useState<import('@supabase/supabase-js').User | null>(null)
  const [avatarError, setAvatarError] = useState(false)
  const [notifications, setNotifications] = useState(() => localStorage.getItem('fieldwork-notifications') === 'true')
  const [digestTime, setDigestTime] = useState(() => localStorage.getItem('fieldwork-digest-time') || '')
  const notificationStatus = typeof Notification === 'undefined' ? 'Unavailable' : Notification.permission === 'granted' ? 'Allowed' : Notification.permission === 'denied' ? 'Blocked' : 'Not set'
  function setNotificationPreference(value: boolean) { setNotifications(value); localStorage.setItem('fieldwork-notifications', String(value)); if (value && typeof Notification !== 'undefined') void Notification.requestPermission() }
  function testNotification() { if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification('Fieldwork', { body: "Your daily task review is ready." }) }
  const avatarUrl = authUser?.user_metadata?.avatar_url || authUser?.user_metadata?.picture || authUser?.identities?.find(item => item.provider === 'google')?.identity_data?.avatar_url || authUser?.identities?.find(item => item.provider === 'google')?.identity_data?.picture
  useEffect(() => setAvatarError(false), [avatarUrl])
  useEffect(() => { void supabase?.auth.getSession().then(({ data }) => setAuthUser(data.session?.user ?? null)); const listener = supabase?.auth.onAuthStateChange((_event, session) => { setAuthUser(session?.user ?? null); setAvatarError(false) }); return () => listener?.data.subscription.unsubscribe() }, [])
  const [workspaceId, setWorkspaceId] = useState('')
  const [pageId, setPageId] = useState(() => new URLSearchParams(location.search).get('page') ?? '')
  const [smart, setSmart] = useState(readSmartView)
  const [day, setDay] = useState(() => dateKey(new Date()))
  const [captureSeed, setCaptureSeed] = useState('')
  const [view, setView] = useState<View>('board')
  const [mobile, setMobile] = useState(() => matchMedia('(width < 768px)').matches)
  const captureBoard = useBoardMotion(view)
  const [desktopSidebar, setDesktopSidebar] = useState(true)
  const [mobileSidebar, setMobileSidebar] = useState(false)
  const sidebar = mobile ? mobileSidebar : desktopSidebar
  const sidebarRef = useSidebarMotion(sidebar, mobile)
  const setSidebar = mobile ? setMobileSidebar : setDesktopSidebar
  const [overlay, setOverlay] = useState<Overlay>(() => new URLSearchParams(location.search).get('account') === '1' ? 'account' : null)
  const [taskId, setTaskId] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<QuickFilter[]>([])
  const [workspaceTag, setWorkspaceTag] = useState('')
  const [tagFilter, setTagFilter] = useState('')
  const [editedWorkspaceId, setEditedWorkspaceId] = useState('')
  const [parent, setParent] = useState<string | null>(null)
  const [draft, setDraft] = useState<{ status: Status; due: string }>({ status: 'To Do', due: '' })
  const [notice, setNotice] = useState('')
  const [imported, setImported] = useState<Database | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const requestedPage = database.pages.find(page => page.id === pageId)
  const workspace = database.workspaces.find(item => item.id === workspaceId) ?? database.workspaces.find(item => item.id === requestedPage?.workspaceId) ?? database.workspaces[0]
  const pages = database.pages.filter(page => page.workspaceId === workspace.id)
  const page = pages.find(item => item.id === pageId) ?? pages[0]
  const allTasks = database.tasks.filter(task => task.pageId === page?.id)
  const tagColors = database.tagColors ?? emptyTagColors
  const workspaceTasks = useMemo(() => {
    const ids = new Set(database.pages.filter(p => p.workspaceId === workspace.id).map(p => p.id))
    return database.tasks.filter(t => ids.has(t.pageId))
  }, [database.pages, database.tasks, workspace.id])
  const knownTags = useMemo(() => uniqueTags([...(workspace.tags ?? []), ...workspaceTasks.flatMap(t => t.tags)])
    .sort((a, b) => a.localeCompare(b)), [workspaceTasks, workspace.tags])
  const editedWorkspace = database.workspaces.find(item => item.id === editedWorkspaceId)
  const filtering = Boolean(query.trim() || filters.length || tagFilter)
  const tasks = allTasks.filter(task => matches(task.title + ' ' + task.tags.join(' '), query) &&
    (!filters.includes('priority') || task.priority === 'High' || task.priority === 'Urgent') &&
    (!filters.includes('overdue') || Boolean(task.due && task.due < day && task.status !== 'Done')) &&
    (!filters.includes('subtasks') || task.subtasks.length > 0) &&
    (!tagFilter || task.tags.some(tag => tagKey(tag) === tagKey(tagFilter))))
  const task = database.tasks.find(item => item.id === taskId)
  const schedule = useMemo(() => smartGroups(workspaceTasks, new Date(day + 'T12:00:00')), [workspaceTasks, day])
  const smartCounts = { today: schedule.today.length, upcoming: schedule.upcoming.reduce((total, section) => total + section.tasks.length, 0) }
  const smartSections = smart === 'today'
    ? [{ name: 'Overdue', tasks: schedule.today.filter(task => task.due < day) }, { name: 'Due today', tasks: schedule.today.filter(task => task.due === day) }]
    : smart === 'upcoming' ? schedule.upcoming
    : smart === 'events' ? [{ name: 'Scheduled', tasks: workspaceTasks.filter(t => t.due)
        .sort((a, b) => (a.due + a.dueTime).localeCompare(b.due + b.dueTime)) }]
    : [{ name: smart === 'notes' ? 'Task notes' : workspaceTag ? 'Tagged tasks' : 'All tasks',
        tasks: workspaceTasks.filter(t => smart === 'notes' ? t.notes.trim() : !workspaceTag || t.tags.some(tag => tagKey(tag) === tagKey(workspaceTag))) }]
  const currentView = primaryViews[smart ?? 'today']
  const smartName = workspaceTag ? '#' + workspaceTag : currentView.label
  const focusTimer = useFocusTimer((taskId, minutes) => setDatabase(data => {
    const task = data.tasks.find(task => task.id === taskId)
    return task ? { ...data, tasks: patchTasks(data.tasks, taskId, { focusedMinutes: task.focusedMinutes + minutes }) } : data
  }))
  const focusedTask = database.tasks.find(task => task.id === focusTimer.timer?.taskId)
  const complete = allTasks.filter(item => item.status === 'Done').length

  const [folderTaskId, setFolderTaskId] = useState('')
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null)
  const [revealedTask, setRevealedTask] = useState('')
  const folderTask = database.tasks.find(item => item.id === folderTaskId)
  const drag = useHoldDrag({
    canDrop(item, target) {
      if (item.kind === 'page') {
        return (target.zone === 'page' || target.zone === 'root') && canMovePage(database.pages, item.id, target.id, target.position)
      }
      const source = database.tasks.find(task => task.id === item.id)
      if (!source) return false
      if (target.zone === 'page') return target.id !== source.pageId && pages.some(page => page.id === target.id)
      if (target.zone === 'date') return (smart === 'calendar' || view === 'calendar') && source.due !== target.id
      if (target.zone === 'lane') return statuses.includes(target.id as Status)
      return target.zone === 'task' && target.id !== source.id && allTasks.some(task => task.id === target.id)
    },
    drop(item, target) {
      if (item.kind === 'page') {
        if (page) setPageId(page.id)
        setDatabase(data => {
          const pages = reorderPage(data.pages, item.id, target.id, target.position)
          return pages === data.pages ? data : { ...data, pages }
        })
      } else if (target.zone === 'page') {
        const destination = pages.find(page => page.id === target.id)
        if (destination) moveToFolder(item.id, destination)
      } else if (target.zone === 'date') {
        updateTask(item.id, { due: target.id })
      } else {
        captureBoard()
        commitMove(data => {
          const source = data.tasks.find(task => task.id === item.id)
          const anchor = target.zone === 'task' ? data.tasks.find(task => task.id === target.id) : undefined
          if (!source || (target.zone === 'task' && (!anchor || anchor.pageId !== source.pageId))) return data
          const status = target.zone === 'lane' ? target.id as Status : view === 'board' && anchor ? anchor.status : source.status
          return { ...data, tasks: moveTask(patchTasks(data.tasks, item.id, { status }), item.id, anchor?.id, target.position === 'after') }
        })
      }
    },
    edge(item, point) {
      if (mobile && !mobileSidebar && item.kind === 'task' && point.x < 12) setMobileSidebar(true)
      if (!mobile && !desktopSidebar && item.kind === 'task' && point.x < 12) setDesktopSidebar(true)
    },
  })

  useEffect(() => {
    function refreshDay() { setDay(dateKey(new Date())) }
    const timer = window.setInterval(refreshDay, 30000)
    window.addEventListener('focus', refreshDay)
    document.addEventListener('visibilitychange', refreshDay)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refreshDay)
      document.removeEventListener('visibilitychange', refreshDay)
    }
  }, [])

  useEffect(() => {
    if (!toast) return
    const timeout = window.setTimeout(() => setToast(null), toast.undo ? 6500 : 2600)
    return () => window.clearTimeout(timeout)
  }, [toast])

  useEffect(() => {
    const media = matchMedia('(width < 768px)')
    function resized() { setMobile(media.matches); setMobileSidebar(false) }
    media.addEventListener('change', resized)
    return () => media.removeEventListener('change', resized)
  }, [])

  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.repeat) return
      const modal = document.querySelector('dialog[open]')
      const editing = event.target instanceof Element && Boolean(event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])'))
      if (event.key === 'Escape' && !modal && !editing) setMobileSidebar(false)
      if ((event.metaKey || event.ctrlKey) && !event.altKey) {
        if (event.key.toLowerCase() === 'k') {
          event.preventDefault()
          setTaskId('')
          setFolderTaskId('')
          setSearch('')
          setOverlay(current => current === 'search' ? null : 'search')
        } else if (event.code === 'Backslash' && !modal) {
          event.preventDefault()
          if (mobile) setMobileSidebar(open => !open)
          else setDesktopSidebar(open => !open)
        }
        return
      }
      if (modal || editing || event.altKey || event.shiftKey) return
      if (event.key.toLowerCase() === 'c' && database.pages.length) {
        event.preventDefault()
        addTask()
      } else if (!smart) {
        const next = views[Number(event.key) - 1]
        if (next && /^[123]$/.test(event.key)) { event.preventDefault(); setView(next.id) }
      }
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  }, [mobile, smart, day, database.pages.length])

  useEffect(() => {
    const url = new URL(location.href)
    if (page) url.searchParams.set('page', page.id)
    else url.searchParams.delete('page')
    if (smart) url.searchParams.set('smart', smart)
    else url.searchParams.delete('smart')
    history.replaceState(null, '', url)
  }, [page, smart])

  function matches(value: string, filter: string) {
    return value.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase())
  }
  function resetFilters() {
    setQuery('')
    setFilters([])
    setTagFilter('')
  }
  function openSmart(view: SmartView, tag = '') {
    setWorkspaceTag(tag)
    setRevealedTask('')
    setSmart(view)
    setMobileSidebar(false)
    setOverlay(null)
  }
  function openPage(item: Page) {
    setRevealedTask('')
    setWorkspaceTag('')
    setSmart(null)
    setWorkspaceId(item.workspaceId)
    setPageId(item.id)
    resetFilters()
    setOverlay(null)
    setMobileSidebar(false)
  }
  function openTask(item: Task) {
    setRevealedTask('')
    setOverlay(null)
    setTaskId(item.id)
  }
  function updateTask(taskId: string, patch: Partial<Task>) {
    if (patch.status) captureBoard()
    const now = new Date()
    setDatabase(data => ({ ...data, tasks: patchTasks(data.tasks, taskId, patch, now) }))
  }
  function removeFromSwipe(task: Task) {
    const index = database.tasks.findIndex(item => item.id === task.id)
    if (index < 0) return
    setDatabase(data => ({ ...data, tasks: data.tasks.filter(item => item.id !== task.id) }))
    setToast({
      text: 'Task deleted',
      undo: () => setDatabase(data => {
        if (data.tasks.some(item => item.id === task.id) || !data.pages.some(page => page.id === task.pageId)) return data
        const tasks = [...data.tasks]
        tasks.splice(index, 0, task)
        return { ...data, tasks }
      }),
    })
  }
  const swipe = {
    revealed: revealedTask,
    reveal: setRevealedTask,
    toggle: (task: Task) => updateTask(task.id, { status: task.status === 'Done' ? 'To Do' : 'Done' }),
    today: (task: Task) => {
      updateTask(task.id, { due: dateKey(new Date()) })
      setToast({ text: 'Scheduled for today' })
    },
    move: openFolderPicker,
    remove: removeFromSwipe,
  }

  function openFolderPicker(item: Task) {
    setTaskId('')
    setFolderTaskId(item.id)
  }
  function moveToFolder(taskId: string, destination: Page) {
    setDatabase(data => {
      if (!data.pages.some(page => page.id === destination.id)) return data
      return { ...data, tasks: data.tasks.map(task => task.id === taskId ? { ...task, pageId: destination.id } : task) }
    })
    setFolderTaskId('')
    setToast({ text: 'Moved to ' + destination.name })
  }
  function startFocus(task: Task) {
    setTaskId('')
    focusTimer.start(task.id)
  }
  function addTask(status: Status = 'To Do', due = smart === 'today' ? day : '', seed = '') {
    setCaptureSeed(seed)
    setDraft({ status, due })
    setOverlay('new-task')
  }
  function saveCapture(capture: Capture, tags: string[]) {
    const task = newTask(capture.pageId, capture.title, draft.status)
    const created = { ...task, tags: workspaceTag ? uniqueTags([...tags, workspaceTag]) : tags, due: capture.due, dueTime: capture.dueTime, priority: capture.priority ?? task.priority, recurrence: capture.recurrence }
    const now = new Date()
    setDatabase(data => data.pages.some(page => page.id === created.pageId)
      ? { ...data, tasks: draft.status === 'Done' ? patchTasks([...data.tasks, { ...created, status: 'To Do' }], created.id, { status: 'Done' }, now) : [...data.tasks, created] } : data)
    setQuery('')
    openTask(created)
  }
  function saveInline(title: string, status: Status, tags: string[], priority: Priority) {
    if (!page) return
    const task = { ...newTask(page.id, title, status), tags, priority }
    setDatabase(data => data.pages.some(item => item.id === task.pageId)
      ? { ...data, tasks: [...data.tasks, task] } : data)
  }
  function setTaskTag(taskId: string, name: string, color: TagColor) {
    setDatabase(data => ({
      ...data,
      tagColors: { ...data.tagColors, [tagKey(name)]: color },
      tasks: data.tasks.map(task => task.id === taskId ? { ...task, tags: uniqueTags([...task.tags, name]) } : task),
    }))
  }
  function patchPage(id: string, patch: Pick<Partial<Page>, 'name' | 'emoji' | 'description'>) {
    setDatabase(data => ({ ...data, pages: data.pages.map(item => item.id === id ? { ...item, ...patch } : item) }))
  }
  function assistantCreate(action: { title: string; folder?: string; priority?: 'low'|'medium'|'high'; dueDate?: string; subtasks?: string[] }) {
    const destination = database.pages.find(p => p.name.toLowerCase() === action.folder?.toLowerCase()) ?? database.pages[0]
    if (!destination) return
    const task = { ...newTask(destination.id, action.title, 'To Do' as Status), priority: action.priority ? (action.priority[0].toUpperCase() + action.priority.slice(1)) as Priority : 'Medium' as Priority, due: action.dueDate ?? '', subtasks: (action.subtasks ?? []).map(title => ({ id: id(), title, done: false })) }
    setDatabase(data => ({ ...data, tasks: [...data.tasks, task] }))
  }
  function deletePageFromSidebar(item: Page) {
    setDatabase(data => ({ ...data, pages: data.pages.filter(p => p.id !== item.id && p.parentId !== item.id), tasks: data.tasks.filter(t => t.pageId !== item.id) }))
    if (page?.id === item.id) { setPageId(''); setSmart('today') }
  }
  function duplicatePageFromSidebar(item: Page) {
    const copy = { ...item, id: id(), name: item.name + ' copy', favorite: false }
    setDatabase(data => ({ ...data, pages: [...data.pages, copy] }))
  }
  function renameTagFromSidebar(name: string, next: string) {
    const oldKey = tagKey(name); const clean = tagName(next); if (!clean) return
    setDatabase(data => ({ ...data, tagColors: { ...data.tagColors, [tagKey(clean)]: data.tagColors?.[oldKey] ?? 'emerald' }, workspaces: data.workspaces.map(w => w.id === workspace.id ? { ...w, tags: (w.tags ?? []).map(t => t === name ? clean : t) } : w), tasks: data.tasks.map(t => ({ ...t, tags: t.tags.map(x => x === name ? clean : x) })) }))
  }
  function deleteTagFromSidebar(name: string) { setDatabase(data => ({ ...data, workspaces: data.workspaces.map(w => w.id === workspace.id ? { ...w, tags: (w.tags ?? []).filter(t => t !== name) } : w), tasks: data.tasks.map(t => ({ ...t, tags: t.tags.filter(x => x !== name) })) })) }
  function selectWorkspace(id: string) {
    setWorkspaceTag('')
    setSmart(null)
    setWorkspaceId(id)
    setPageId('')
    resetFilters()
    setMobileSidebar(false)
  }
  function manageWorkspace(item: Workspace, mode: 'rename-workspace' | 'delete-workspace') {
    setEditedWorkspaceId(item.id)
    setOverlay(mode)
  }
  function deleteWorkspace() {
    if (!editedWorkspace || editedWorkspace.demo || database.workspaces.length < 2) return
    const deletingId = editedWorkspace.id
    setDatabase(data => {
      if (data.workspaces.length < 2 || !data.workspaces.some(item => item.id === deletingId && !item.demo)) return data
      const removedPages = new Set(data.pages.filter(item => item.workspaceId === deletingId).map(item => item.id))
      return { ...data, workspaces: data.workspaces.filter(item => item.id !== deletingId),
        pages: data.pages.filter(item => !removedPages.has(item.id)),
        tasks: data.tasks.filter(item => !removedPages.has(item.pageId)),
      }
    })
    if (workspace.id === deletingId) selectWorkspace(database.workspaces.find(item => item.id !== deletingId)!.id)
    setOverlay(null)
  }
  function addPage(parentId?: string) {
    setParent(parentId ?? null)
    setOverlay('new-page')
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const name = String(values.get('name') ?? '').trim()
    if (!name) return
    if (overlay === 'new-tag') {
      const tag = tagName(name)
      const color = colorOptions.find(c => c === values.get('color'))
      if (!color || !tag) return
      setDatabase(data => ({ ...data, tagColors: { ...data.tagColors, [tagKey(tag)]: color },
        workspaces: data.workspaces.map(w => w.id === workspace.id ? { ...w, tags: uniqueTags([...(w.tags ?? []), tag]) } : w) }))
      openSmart('tasks', tag)
    }
    if (overlay === 'new-page' || overlay === 'edit-page') {
      const properties = { name, emoji: String(values.get('emoji')).trim() || '📄', description: String(values.get('description')).trim() }
      if (overlay === 'edit-page' && page) patchPage(page.id, properties)
      else {
        const created = { ...newPage(workspace.id, name, parent), ...properties }
        setDatabase(data => ({ ...data, pages: [...data.pages, created] }))
        openPage(created)
      }
    }
    if (overlay === 'rename-workspace' && editedWorkspace) {
      setDatabase(data => ({ ...data, workspaces: data.workspaces.map(item => item.id === editedWorkspace.id ? { ...item, name } : item) }))
    }
    if (overlay === 'new-workspace') {
      const workspace = { id: id(), name }
      setDatabase(data => ({ ...data, workspaces: [...data.workspaces, workspace] }))
      selectWorkspace(workspace.id)
    }
    setOverlay(null)
  }
  function exportBackup() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(database, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'fieldwork-backup.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setNotice('Backup downloaded.')
  }
  function replaceDatabase(data: Database, message: string) {
    setDatabase(data)
    setWorkspaceId('')
    setPageId('')
    setTaskId('')
    setQuery('')
    setImported(null)
    setConfirmClear(false)
    setNotice(message)
  }
  function openSettings() {
    setNotice('')
    setConfirmClear(false)
    setImported(null)
    setOverlay('settings')
  }

  const editing = overlay === 'edit-page'
  const pageForm = editing || overlay === 'new-page'
  return <div className="app">
    {mobile && <button className={'mobile-backdrop' + (sidebar ? ' open' : '')} tabIndex={-1} aria-label="Close navigation" onClick={() => setSidebar(false)} />}
    <div ref={sidebarRef} id="workspace-sidebar" className="sidebar-shell" inert={!sidebar}><Sidebar key={workspace.id} tags={knownTags} colors={tagColors} activeTag={workspaceTag}
      favorite={item => setDatabase(data => ({ ...data, pages: data.pages.map(p => p.id === item.id ? { ...p, favorite: !p.favorite } : p) }))}
      openTag={name => openSmart('tasks', workspaceTag === name ? '' : name)} addTag={() => setOverlay('new-tag')} workspaces={database.workspaces} workspace={workspace} pages={pages} pageId={smart ? undefined : page?.id} smart={smart} smartCounts={smartCounts} openSmart={openSmart} dark={database.theme === 'dark'}
      selectWorkspace={selectWorkspace} renameWorkspace={item => manageWorkspace(item, 'rename-workspace')} deleteWorkspace={item => manageWorkspace(item, 'delete-workspace')} selectPage={id => { const selected = pages.find(item => item.id === id); if (selected) openPage(selected) }}
      drag={drag} addPage={addPage} addWorkspace={() => setOverlay('new-workspace')} search={() => { setSearch(''); setOverlay('search') }}
      renamePage={(item, name) => patchPage(item.id, { name })} duplicatePage={duplicatePageFromSidebar} deletePage={deletePageFromSidebar} renameTag={renameTagFromSidebar} deleteTag={deleteTagFromSidebar}
      settings={openSettings}
      theme={() => setDatabase(data => ({ ...data, theme: data.theme === 'dark' ? 'light' : 'dark' }))} collapse={() => setSidebar(false)} /></div>
    <main inert={mobile && sidebar}>
      <header className="topbar">{(mobile || !sidebar) && <button className="icon" title="Open sidebar" aria-expanded={sidebar} aria-controls="workspace-sidebar" onClick={() => setSidebar(true)}>{mobile ? <Menu size={21} /> : <PanelLeft size={19} />}</button>}
        <div className="breadcrumb"><span>{workspace.name}</span>{(smart || page) && <><ChevronRight size={14} /><strong>{smart ? smartName : page?.name}</strong></>}</div>
        <div className="header-actions"><span className="sync-status" data-status={sync.status} role="status" title={sync.status}><span>{sync.status}</span></span>
        {authUser ? (() => { const name = String(authUser.user_metadata?.full_name || authUser.email || 'User'); return <button className="account-avatar-button" aria-label="Open account settings" title={name} onClick={() => setOverlay('account')}>{avatarUrl && !avatarError ? <img src={avatarUrl} alt={name} referrerPolicy="no-referrer" crossOrigin="anonymous" className="w-full h-full object-cover" onError={() => setAvatarError(true)} /> : <span>{name.slice(0, 1).toUpperCase()}</span>}</button> })() : <button className="button secondary account-button" onClick={() => setOverlay('account')}>Account</button>}
        {!smart && page && <button className="icon" title="Edit page details" onClick={() => setOverlay('edit-page')}><Ellipsis size={21} /></button>}</div>
      </header>
      <div className="content">
        {warning && <p className="warning" role="status">{warning}</p>}
        {smart ? <>
          <div className="project smart-project"><div className="project-icon smart-icon"><currentView.Icon size={26}/></div>
            <div className="project-intro"><div><h1>{smartName}</h1><p>{workspaceTag ? 'Tasks with this tag across all folders.' : currentView.description}</p></div>
              {database.pages.length > 0 && <button className="button primary desktop-add-task" onClick={() => addTask()}><Plus size={17}/> New task</button>}
            </div>
          </div>
          {smart === 'calendar' ? <TaskViews key={workspace.id} view="calendar" tasks={workspaceTasks} today={day} filtering={false}
            open={openTask} add={addTask} update={updateTask} drag={drag} folder={openFolderPicker} focus={startFocus} swipe={swipe}
            tagColors={tagColors} knownTags={knownTags} filterTag={name => openSmart('tasks', name)} addInline={saveInline} />
            : <SmartTasks key={smartName} view={smart} sections={smartSections} pages={pages} open={openTask} complete={swipe.toggle}
              folder={openFolderPicker} focus={startFocus} drag={drag} swipe={swipe} />}
        </> : page ? <>
          <div className="project">
            <div className="project-intro">
              <div className="page-heading">
                <button className="project-icon" title="Edit page icon" onClick={() => setOverlay('page-icon')}>{page.emoji}</button>
                <div>
                  <h1>{page.name}</h1>
                  <PageSubtitle key={page.id} description={page.description} save={description => patchPage(page.id, { description })} />
                </div>
              </div>
              <div className="progress-summary"><div><span>Project progress</span><strong>{complete}<span> / {allTasks.length}</span></strong></div><div className="progress-track" role="progressbar" aria-label="Project progress" aria-valuenow={complete} aria-valuemax={allTasks.length || 1} aria-valuetext={complete + ' of ' + allTasks.length + ' tasks complete'}>
                <span style={{ width: (100 * complete / (allTasks.length || 1)) + '%' }} />
              </div></div>
            </div>
          </div>
          <div className="toolbar"><div className="views" aria-label="Task view">{views.map(({ id, name, Icon }) => <button key={id} data-view={id} aria-pressed={view === id} onClick={() => setView(id)}>{view === id && <span className="view-pill" aria-hidden="true" />}<Icon size={16} />{name}</button>)}</div>
            <div className="toolbar-actions"><label className="filter"><Search size={15} /><input type="search" aria-label="Filter tasks" placeholder="Filter tasks…" value={query} onChange={event => setQuery(event.target.value)} /></label><button className="button primary desktop-add-task" onClick={() => addTask()}><Plus size={17} /> New task</button></div>
          </div>
          <div className="quick-filters" aria-label="Task filters">{quickFilters.map(({ id, label }) => <button key={id} className="filter-chip" aria-pressed={filters.includes(id)}
            onClick={() => setFilters(current => current.includes(id) ? current.filter(filter => filter !== id) : [...current, id])}>{label}</button>)}
            {tagFilter && <button className="filter-chip" aria-pressed="true" aria-label={'Clear tag filter ' + tagFilter} onClick={() => setTagFilter('')}>#{tagFilter} ×</button>}
            {filtering && <span className="filter-count" role="status">{tasks.length} of {allTasks.length} tasks</span>}
          </div>
          <TaskViews today={day} runningTaskId={focusTimer.timer?.phase === 'focus' && focusTimer.timer.endsAt !== null ? focusTimer.timer.taskId : undefined}
            filtering={filtering} key={page.id} tasks={tasks} view={view} open={openTask} add={addTask} update={updateTask} drag={drag} folder={openFolderPicker} focus={startFocus} swipe={swipe} tagColors={tagColors} knownTags={knownTags}
            filterTag={tag => setTagFilter(current => tagKey(current) === tagKey(tag) ? '' : tag)} addInline={saveInline} />
        </> : <section className="empty"><FolderOpen size={32} /><h1>{workspace.name}</h1><p>Create a page to start organizing your tasks.</p><button className="button primary" onClick={() => addPage()}><Plus size={17} /> New page</button></section>}
      </div>
      {mobile && <nav className="mobile-tabs" aria-label="Workspace shortcuts">
        {!smart && page && views.map(({ id, name, Icon }) => <button key={id} data-view={id} aria-pressed={view === id} onClick={() => setView(id)}>{view === id && <span className="view-pill" aria-hidden="true" />}<Icon size={20} /><span>{id === 'table' ? 'List' : name}</span></button>)}
        {smart && <><button aria-pressed={smart === 'today'} onClick={() => openSmart('today')}><Sunrise size={20}/><span>Today</span></button>
          <button aria-pressed={smart === 'upcoming'} onClick={() => openSmart('upcoming')}><CalendarDays size={20}/><span>Upcoming</span></button></>}
        <button aria-pressed={overlay === 'settings'} onClick={openSettings}><Settings size={20} /><span>Settings</span></button>
        <button className="mobile-quick-add" aria-label={database.pages.length ? 'New task' : 'New page'} onClick={() => database.pages.length ? addTask() : addPage()}><Plus size={25} /></button>
      </nav>}
    </main><Assistant folders={pages.map(item => item.name)} create={assistantCreate} hidden={mobile && sidebar} />
    {mobile && <div className="mobile-bottom-scrim" aria-hidden="true" />}
    <InstallBanner install={install} blocked={Boolean(overlay || task || folderTask || mobileSidebar || focusedTask)} />
    {task && <TaskDrawer key={task.id} task={task} knownTags={knownTags} tagColors={tagColors} addTag={(name, color) => setTaskTag(task.id, name, color)} pages={database.pages} workspaces={database.workspaces} move={destination => moveToFolder(task.id, destination)} focus={() => startFocus(task)} close={() => setTaskId('')} update={patch => updateTask(task.id, patch)} remove={() => { setDatabase(data => ({ ...data, tasks: data.tasks.filter(item => item.id !== task.id) })); setTaskId('') }} />}
    {folderTask && <FolderPicker task={folderTask} workspaces={database.workspaces} pages={database.pages} move={destination => moveToFolder(folderTask.id, destination)} close={() => setFolderTaskId('')} />}
    {focusedTask && focusTimer.timer && <FocusPill title={focusedTask.title} phase={focusTimer.timer.phase} seconds={focusTimer.remaining}
      paused={focusTimer.timer.endsAt === null} toggle={focusTimer.toggle} finish={focusTimer.finish} />}
    {drag.active && <div className="drag-preview" data-kind={drag.active.item.kind} aria-hidden="true" style={{
      left: Math.max(8, Math.min(drag.active.point.x + 14, window.innerWidth - 248)),
      top: Math.max(8, Math.min(drag.active.point.y + 16, window.innerHeight - 55)),
    }}>{drag.active.item.title}</div>}
    <div className="move-toast-region" role="status">{toast && <div className="move-toast"><span>{toast.text}</span>{toast.undo && <button className="button secondary" onClick={() => { toast.undo?.(); setToast(null) }}>Undo</button>}</div>}</div>
    {overlay === 'search' && <Dialog title="Search workspace" close={() => setOverlay(null)}>
      <form className="palette" onSubmit={event => { event.preventDefault(); const result = event.currentTarget.querySelector<HTMLButtonElement>('.results button')
        if (result) result.click()
        else if (database.pages.length && search.trim()) addTask('To Do', smart === 'today' ? day : '', search) }}>
        <label className="palette-input"><Search size={18} /><input autoFocus aria-label="Search pages and tasks" placeholder="Find a page or task…" value={search} onChange={event => {
          const value = event.target.value
          if (value.startsWith('+') && database.pages.length) addTask('To Do', smart === 'today' ? day : '', value.slice(1).trimStart())
          else setSearch(value)
        }} /></label>
        {database.pages.length > 0 && <button type="button" className="button secondary command-capture" onClick={() => addTask('To Do', smart === 'today' ? day : '', search)}><Plus size={16}/> Quick add task</button>}
        <div className="results">{database.pages.filter(item => matches(item.name, search)).slice(0, 10).map(item => <button type="button" key={item.id} onClick={() => openPage(item)}><span>{item.emoji} {item.name}</span><small>{database.workspaces.find(workspace => workspace.id === item.workspaceId)?.name}</small></button>)}
          {database.tasks.filter(item => matches(item.title + ' ' + item.tags.join(' '), search)).slice(0, 12).map(item => <button type="button" key={item.id} onClick={() => { const owner = database.pages.find(page => page.id === item.pageId); if (owner) openPage(owner); openTask(item) }}><span>{item.title}</span><small>{database.pages.find(page => page.id === item.pageId)?.name}</small></button>)}
          {!database.pages.some(item => matches(item.name, search)) && !database.tasks.some(item => matches(item.title + ' ' + item.tags.join(' '), search)) && <p>No matching pages or tasks.</p>}
        </div>
      </form>
    </Dialog>}
    {overlay === 'account' && <Dialog title="Fieldwork account" close={() => {
      const url = new URL(location.href)
      url.searchParams.delete('account')
      history.replaceState(null, '', url)
      setOverlay(null)
    }}><div className="settings"><AccountSettings sync={sync} /><CloudSettings sync={sync} /></div></Dialog>}
    {overlay === 'settings' && <Dialog title="Workspace settings" close={() => setOverlay(null)}><div className="settings settings-modal">
      <InstallSettings install={install} />
      <AccountSettings sync={sync} />
      <CloudSettings sync={sync} />
      <section><h3>Appearance & preferences</h3><div className="settings-row"><label htmlFor="theme-select">Theme</label><select id="theme-select" value={database.theme} onChange={event => setDatabase(data => ({ ...data, theme: event.target.value as 'dark'|'light' }))}><option value="dark">Dark</option><option value="light">Light</option></select></div><p>Tasks: {database.tasks.length} total · {database.tasks.filter(item => item.status !== 'Done').length} active · {database.tasks.filter(item => item.status === 'Done').length} completed</p></section>
      <section><h3>Notifications & reminders</h3><div className="settings-row"><label htmlFor="notifications">Browser notifications</label><button id="notifications" className="button secondary" onClick={() => setNotificationPreference(!notifications)}>{notifications ? 'On' : 'Off'} · {notificationStatus}</button></div><div className="settings-row"><label htmlFor="digest-time">Daily digest</label><input id="digest-time" type="time" value={digestTime} onChange={event => { setDigestTime(event.target.value); localStorage.setItem('fieldwork-digest-time', event.target.value) }} /></div><button className="button secondary" onClick={testNotification}>Send test notification</button></section>
      <section><h3>AI Assistant preferences</h3><div className="settings-row"><label htmlFor="ai-style">Subtask style</label><select id="ai-style" defaultValue="concise"><option value="concise">Concise: 3 steps</option><option value="detailed">Detailed: 5–7 steps</option></select></div><div className="settings-row"><label htmlFor="ai-language">Language</label><select id="ai-language" defaultValue="auto"><option value="auto">Auto-detect</option><option value="en">English</option><option value="fr">French</option></select></div></section>
      <section><h3>Privacy & security</h3><p>Offline cache: {(JSON.stringify(database).length / 1024).toFixed(1)} KB</p><button className="button secondary" onClick={() => void supabase?.auth.signOut({ scope: 'others' })}>Sign out of other devices</button></section>
      <section><h3>Backups</h3><p>Download your browser data or restore it from a Fieldwork JSON backup.</p>
        <div className="flex flex-wrap gap-2"><button className="button secondary" onClick={exportBackup}><Download size={16} /> Export JSON</button><button className="button secondary" onClick={() => file.current?.click()}><Upload size={16} /> Import JSON</button></div>
        <input hidden ref={file} type="file" accept=".json,application/json" onChange={async event => { const input = event.currentTarget; const selected = input.files?.[0]; input.value = ''; if (!selected) return; setImported(null); try { if (selected.size > backupLimit) throw new Error('Backup too large'); setImported(parseBackup(await selected.text())); setNotice('Replace your current workspace data with this backup?') } catch { setNotice('This file is not a valid Fieldwork backup.') } }} />
        {imported && <div className="dialog-actions"><button className="button secondary" onClick={() => { setImported(null); setNotice('') }}>Cancel</button><button className="button primary" onClick={() => replaceDatabase(imported, 'Backup restored.')}>Replace workspace data</button></div>}
        {notice && <p role="status">{notice}</p>}
      </section>
      <section><h3>Demo data</h3><p>Remove sample tasks and empty sample pages. Your own tasks and pages are kept.</p>
        <div className="flex flex-wrap gap-2">{confirmClear && <button className="button secondary" onClick={() => setConfirmClear(false)}>Cancel</button>}<button className="button danger" disabled={![...database.workspaces, ...database.pages, ...database.tasks].some(item => item.demo)} onClick={() => confirmClear ? replaceDatabase(clearDemo(database), 'Demo data cleared.') : setConfirmClear(true)}>{confirmClear ? 'Confirm removal' : 'Clear Demo Data'}</button></div>
      </section>
    </div></Dialog>}
    {overlay === 'page-icon' && page && <EmojiPicker key={page.id} value={page.emoji} close={() => setOverlay(null)} save={emoji => { patchPage(page.id, { emoji }); setOverlay(null) }} />}
    {overlay === 'delete-workspace' && editedWorkspace && <Dialog title="Delete workspace" close={() => setOverlay(null)}>
      <div className="editor"><p>Delete {editedWorkspace.name} and its pages and tasks from this workspace?</p>
        <div className="dialog-actions"><button className="button secondary" onClick={() => setOverlay(null)}>Cancel</button><button className="button danger" onClick={deleteWorkspace}>Delete workspace</button></div>
      </div>
    </Dialog>}
    {overlay === 'new-task' && <Dialog keyboardAware title="New task" close={() => setOverlay(null)}>
      <QuickCapture pages={database.pages} workspaces={database.workspaces} pageId={page?.id ?? database.pages[0]?.id ?? ''} due={draft.due} known={knownTags} colors={tagColors} seed={captureSeed} save={saveCapture} close={() => setOverlay(null)} />
    </Dialog>}
    {overlay && !['search', 'settings', 'account', 'new-task', 'page-icon', 'delete-workspace'].includes(overlay) && <Dialog title={editing ? 'Edit page' : overlay === 'new-page' ? (parent ? 'New page' : 'New folder') : overlay === 'new-tag' ? 'New tag' : overlay === 'rename-workspace' ? 'Rename workspace' : 'New workspace'} close={() => setOverlay(null)}>
      <form className="editor" onSubmit={submit}><label>Name<input name="name" autoFocus required maxLength={overlay === 'new-tag' ? 40 : 150} defaultValue={editing ? page?.name : overlay === 'rename-workspace' ? editedWorkspace?.name : ''} /></label>
        {overlay === 'new-tag' && <label>Color<select name="color">{colorOptions.map(color => <option key={color} value={color}>{color}</option>)}</select></label>}
        {pageForm && <><label>Emoji<input name="emoji" maxLength={24} defaultValue={editing ? page?.emoji : parent ? '📄' : '📁'} /></label><label>Description<textarea name="description" rows={3} defaultValue={editing ? page?.description : ''} /></label></>}
        <div className="dialog-actions"><button type="button" className="button secondary" onClick={() => setOverlay(null)}>Cancel</button><button className="button primary">{editing || overlay === 'rename-workspace' ? 'Save changes' : 'Create'}</button></div>
      </form>
    </Dialog>}
  </div>
}
