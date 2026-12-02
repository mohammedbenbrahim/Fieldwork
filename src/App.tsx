import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CalendarDays, ChevronRight, Columns3, Download, Ellipsis, FolderOpen, List, Menu, PanelLeft, Plus, Search, Settings, Upload } from 'lucide-react'
import AccountSettings from './components/AccountSettings'
import CloudSettings from './components/CloudSettings'
import InstallSettings, { useInstallPrompt } from './components/InstallSettings'
import { useCloudSync } from './hooks/useCloudSync'
import Dialog from './components/Dialog'
import Sidebar from './components/Sidebar'
import TaskDrawer from './components/TaskDrawer'
import TaskViews from './components/TaskViews'
import { useDatabase } from './hooks/useDatabase'
import type { Database, Page, Status, Task, View } from './types'
import { clearDemo, id, moveTask, newPage, newTask, parseBackup } from './utils/data'

type Overlay = 'search' | 'settings' | 'account' | 'new-task' | 'new-page' | 'edit-page' | 'new-workspace' | null
const views = [{ id: 'board', name: 'Board', Icon: Columns3 }, { id: 'table', name: 'Table', Icon: List }, { id: 'calendar', name: 'Calendar', Icon: CalendarDays }] as const

export default function App() {
  const { database, setDatabase, warning } = useDatabase()
  const sync = useCloudSync(database, setDatabase, !warning)
  const install = useInstallPrompt()
  const [workspaceId, setWorkspaceId] = useState('')
  const [pageId, setPageId] = useState(() => new URLSearchParams(location.search).get('page') ?? '')
  const [view, setView] = useState<View>('board')
  const [mobile, setMobile] = useState(() => matchMedia('(width < 768px)').matches)
  const [desktopSidebar, setDesktopSidebar] = useState(true)
  const [mobileSidebar, setMobileSidebar] = useState(false)
  const sidebar = mobile ? mobileSidebar : desktopSidebar
  const setSidebar = mobile ? setMobileSidebar : setDesktopSidebar
  const [overlay, setOverlay] = useState<Overlay>(() => new URLSearchParams(location.search).get('account') === '1' ? 'account' : null)
  const [taskId, setTaskId] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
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
  const tasks = allTasks.filter(task => matches(task.title + ' ' + task.tags.join(' '), query))
  const task = database.tasks.find(item => item.id === taskId)
  const complete = allTasks.filter(item => item.status === 'Done').length

  useEffect(() => {
    const media = matchMedia('(width < 768px)')
    function resized() { setMobile(media.matches); setMobileSidebar(false) }
    media.addEventListener('change', resized)
    return () => media.removeEventListener('change', resized)
  }, [])

  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) setMobileSidebar(false)
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setTaskId('')
        setSearch('')
        setOverlay(current => current === 'search' ? null : 'search')
      }
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  }, [])

  useEffect(() => {
    const url = new URL(location.href)
    if (page) url.searchParams.set('page', page.id)
    else url.searchParams.delete('page')
    history.replaceState(null, '', url)
  }, [page])

  function matches(value: string, filter: string) {
    return value.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase())
  }
  function openPage(item: Page) {
    setWorkspaceId(item.workspaceId)
    setPageId(item.id)
    setQuery('')
    setOverlay(null)
    setMobileSidebar(false)
  }
  function openTask(item: Task) {
    setOverlay(null)
    setTaskId(item.id)
  }
  function updateTask(taskId: string, patch: Partial<Task>) {
    setDatabase(data => ({ ...data, tasks: data.tasks.map(item => item.id === taskId ? { ...item, ...patch } : item) }))
  }
  function addTask(status: Status = 'To Do', due = '') {
    setDraft({ status, due })
    setOverlay('new-task')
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
    if (overlay === 'new-task' && page) {
      const created = { ...newTask(page.id, name, draft.status), due: draft.due }
      setDatabase(data => ({ ...data, tasks: [...data.tasks, created] }))
      setQuery('')
      openTask(created)
    }
    if (overlay === 'new-page' || overlay === 'edit-page') {
      const properties = { name, emoji: String(values.get('emoji')).trim() || '📄', description: String(values.get('description')).trim() }
      if (overlay === 'edit-page' && page) setDatabase(data => ({ ...data, pages: data.pages.map(item => item.id === page.id ? { ...item, ...properties } : item) }))
      else {
        const created = { ...newPage(workspace.id, name, parent), ...properties }
        setDatabase(data => ({ ...data, pages: [...data.pages, created] }))
        openPage(created)
      }
    }
    if (overlay === 'new-workspace') {
      const workspace = { id: id(), name }
      setDatabase(data => ({ ...data, workspaces: [...data.workspaces, workspace] }))
      setWorkspaceId(workspace.id)
      setPageId('')
      setQuery('')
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
    {(mobile || sidebar) && <div id="workspace-sidebar" className={'sidebar-shell' + (sidebar ? ' open' : '')} inert={mobile && !sidebar}><Sidebar workspaces={database.workspaces} workspace={workspace} pages={pages} pageId={page?.id} dark={database.theme === 'dark'}
      selectWorkspace={id => { setWorkspaceId(id); setPageId(''); setQuery('') }} selectPage={id => { const selected = pages.find(item => item.id === id); if (selected) openPage(selected) }}
      addPage={addPage} addWorkspace={() => setOverlay('new-workspace')} search={() => { setSearch(''); setOverlay('search') }}
      settings={openSettings}
      theme={() => setDatabase(data => ({ ...data, theme: data.theme === 'dark' ? 'light' : 'dark' }))} collapse={() => setSidebar(false)} /></div>}
    <main inert={mobile && sidebar}>
      <header className="topbar">{(mobile || !sidebar) && <button className="icon" title="Open sidebar" aria-expanded={sidebar} aria-controls={mobile ? "workspace-sidebar" : undefined} onClick={() => setSidebar(true)}>{mobile ? <Menu size={21} /> : <PanelLeft size={19} />}</button>}
        <div className="breadcrumb"><span>{workspace.name}</span>{page && <><ChevronRight size={14} /><strong>{page.name}</strong></>}</div>
        <span className="sync-status" data-status={sync.status} title={sync.status}>{sync.status}</span>
        <button className="button secondary account-button" onClick={() => setOverlay('account')}>Account</button>
        {page && <button className="icon" title="Edit page details" onClick={() => setOverlay('edit-page')}><Ellipsis size={21} /></button>}
      </header>
      <div className="content">
        {warning && <p className="warning" role="status">{warning}</p>}
        {page ? <>
          <div className="project"><button className="project-icon" title="Edit page icon" onClick={() => setOverlay('edit-page')}>{page.emoji}</button>
            <div className="project-intro"><div><h1>{page.name}</h1>{page.description && <p>{page.description}</p>}</div>
              <div className="progress-summary"><div><span>Project progress</span><strong>{complete}<span> / {allTasks.length}</span></strong></div><progress aria-label="Project progress" value={complete} max={allTasks.length || 1} /></div>
            </div>
          </div>
          <div className="toolbar"><div className="views" aria-label="Task view">{views.map(({ id, name, Icon }) => <button key={id} aria-pressed={view === id} onClick={() => setView(id)}><Icon size={16} />{name}</button>)}</div>
            <div className="toolbar-actions"><label className="filter"><Search size={15} /><input type="search" aria-label="Filter tasks" placeholder="Filter tasks…" value={query} onChange={event => setQuery(event.target.value)} /></label><button className="button primary desktop-add-task" onClick={() => addTask()}><Plus size={17} /> New task</button></div>
          </div>
          <TaskViews key={page.id} tasks={tasks} view={view} open={openTask} add={addTask} update={updateTask} move={(taskId, status, anchor, after) => setDatabase(data => ({ ...data, tasks: moveTask(data.tasks, taskId, status, anchor, after) }))} />
          <footer className="workspace-meta">{tasks.length} {tasks.length === 1 ? 'task' : 'tasks'} {query.trim() ? 'matching filter' : 'in this project'}</footer>
        </> : <section className="empty"><FolderOpen size={32} /><h1>{workspace.name}</h1><p>Create a page to start organizing your tasks.</p><button className="button primary" onClick={() => addPage()}><Plus size={17} /> New page</button></section>}
      </div>
      {mobile && <nav className="mobile-tabs" aria-label="Workspace shortcuts">
        {page && views.map(({ id, name, Icon }) => <button key={id} aria-pressed={view === id} onClick={() => setView(id)}><Icon size={20} /><span>{id === 'table' ? 'List' : name}</span></button>)}
        <button aria-pressed={overlay === 'settings'} onClick={openSettings}><Settings size={20} /><span>Settings</span></button>
        <button className="mobile-quick-add" aria-label={page ? 'New task' : 'New page'} onClick={() => page ? addTask() : addPage()}><Plus size={25} /></button>
      </nav>}
    </main>
    {task && <TaskDrawer key={task.id} task={task} close={() => setTaskId('')} update={patch => updateTask(task.id, patch)} remove={() => { setDatabase(data => ({ ...data, tasks: data.tasks.filter(item => item.id !== task.id) })); setTaskId('') }} />}
    {overlay === 'search' && <Dialog title="Search workspace" close={() => setOverlay(null)}>
      <form className="palette" onSubmit={event => { event.preventDefault(); event.currentTarget.querySelector<HTMLButtonElement>('.results button')?.click() }}>
        <label className="palette-input"><Search size={18} /><input autoFocus aria-label="Search pages and tasks" placeholder="Find a page or task…" value={search} onChange={event => setSearch(event.target.value)} /></label>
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
    {overlay === 'settings' && <Dialog title="Workspace settings" close={() => setOverlay(null)}><div className="settings">
      <InstallSettings install={install} />
      <AccountSettings sync={sync} />
      <CloudSettings sync={sync} />
      <section><h3>Backups</h3><p>Download your browser data or restore it from a Fieldwork JSON backup.</p>
        <div className="flex flex-wrap gap-2"><button className="button secondary" onClick={exportBackup}><Download size={16} /> Export JSON</button><button className="button secondary" onClick={() => file.current?.click()}><Upload size={16} /> Import JSON</button></div>
        <input hidden ref={file} type="file" accept=".json,application/json" onChange={async event => { const input = event.currentTarget; const selected = input.files?.[0]; input.value = ''; if (!selected) return; setImported(null); try { setImported(parseBackup(await selected.text())); setNotice('Replace your current workspace data with this backup?') } catch { setNotice('This file is not a valid Fieldwork backup.') } }} />
        {imported && <div className="dialog-actions"><button className="button secondary" onClick={() => { setImported(null); setNotice('') }}>Cancel</button><button className="button primary" onClick={() => replaceDatabase(imported, 'Backup restored.')}>Replace workspace data</button></div>}
        {notice && <p role="status">{notice}</p>}
      </section>
      <section><h3>Demo data</h3><p>Remove sample tasks and empty sample pages. Your own tasks and pages are kept.</p>
        <div className="flex flex-wrap gap-2">{confirmClear && <button className="button secondary" onClick={() => setConfirmClear(false)}>Cancel</button>}<button className="button danger" disabled={![...database.workspaces, ...database.pages, ...database.tasks].some(item => item.demo)} onClick={() => confirmClear ? replaceDatabase(clearDemo(database), 'Demo data cleared.') : setConfirmClear(true)}>{confirmClear ? 'Confirm removal' : 'Clear Demo Data'}</button></div>
      </section>
    </div></Dialog>}
    {overlay && !['search', 'settings', 'account'].includes(overlay) && <Dialog title={editing ? 'Edit page' : overlay === 'new-page' ? 'New page' : overlay === 'new-workspace' ? 'New workspace' : 'New task'} close={() => setOverlay(null)}>
      <form className="editor" onSubmit={submit}><label>{overlay === 'new-task' ? 'Task name' : 'Name'}<input name="name" autoFocus required maxLength={150} defaultValue={editing ? page?.name : ''} /></label>
        {pageForm && <><label>Emoji<input name="emoji" maxLength={24} defaultValue={editing ? page?.emoji : '📄'} /></label><label>Description<textarea name="description" rows={3} defaultValue={editing ? page?.description : ''} /></label></>}
        <div className="dialog-actions"><button type="button" className="button secondary" onClick={() => setOverlay(null)}>Cancel</button><button className="button primary">{editing ? 'Save changes' : 'Create'}</button></div>
      </form>
    </Dialog>}
  </div>
}
