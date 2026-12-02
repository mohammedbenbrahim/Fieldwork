import { useEffect, useState } from 'react'
import { CalendarDays, ChevronDown, ChevronRight, ChevronsUpDown, Command, GripVertical, Moon, PanelLeftClose, Plus, Search, Settings, Sun, Sunrise } from 'lucide-react'
import type { HoldDrag } from '../hooks/useHoldDrag'
import type { Page, SmartView, Workspace } from '../types'

interface Props {
  workspaces: Workspace[]
  workspace: Workspace
  pages: Page[]
  pageId?: string
  dark: boolean
  selectWorkspace: (id: string) => void
  selectPage: (id: string) => void
  addPage: (parentId?: string) => void
  addWorkspace: () => void
  search: () => void
  settings: () => void
  theme: () => void
  collapse: () => void
  drag: HoldDrag
  smart: SmartView | null
  smartCounts: Record<SmartView, number>
  openSmart: (view: SmartView) => void
}

export default function Sidebar(props: Props) {
  const [closed, setClosed] = useState<string[]>([])
  const { active, source } = props.drag
  const destination = active?.target
  const hoverFolder = destination?.zone === 'page' && (active?.item.kind === 'task' || destination.position === 'inside') ? destination.id : ''
  useEffect(() => {
    if (!hoverFolder || !closed.includes(hoverFolder)) return
    const timeout = window.setTimeout(() => setClosed(items => items.filter(id => id !== hoverFolder)), 500)
    return () => window.clearTimeout(timeout)
  }, [hoverFolder, closed])

  function tree(parentId: string | null, depth: number) {
    return props.pages.filter(page => page.parentId === parentId).map(page => {
      const hasChildren = props.pages.some(child => child.parentId === page.id)
      const expanded = !closed.includes(page.id)
      const drop = destination?.zone === 'page' && destination.id === page.id ? (active?.item.kind === 'task' ? 'inside' : destination.position) : undefined
      return <div key={page.id}>
        <div className={'page-row ' + (props.pageId === page.id ? 'selected' : '')} style={{ paddingInlineStart: 5 + Math.min(depth, 8) * 11 }} data-drop-zone="page" data-drop-id={page.id} data-drop-position={drop}
          data-drag-source={active?.item.kind === 'page' && active.item.id === page.id || undefined}
          {...source({ kind: 'page', id: page.id, title: page.name })}>
          <span className="page-grip" aria-hidden="true"><GripVertical size={14} /></span>
          {hasChildren ? <button className="icon tree-toggle" data-no-drag title={expanded ? 'Collapse ' + page.name : 'Expand ' + page.name} aria-expanded={expanded} onClick={() => setClosed(expanded ? [...closed, page.id] : closed.filter(id => id !== page.id))}>{expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}</button> : <span className="tree-spacer" />}
          <button className="page-link" aria-current={props.pageId === page.id ? 'page' : undefined} onClick={() => props.selectPage(page.id)}><span aria-hidden="true">{page.emoji}</span><span>{page.name}</span></button>
          <button className="icon child-add" data-no-drag title={'Add subpage to ' + page.name} onClick={() => { setClosed(closed.filter(id => id !== page.id)); props.addPage(page.id) }}><Plus size={14} /></button>
        </div>
        {hasChildren && expanded && tree(page.id, depth + 1)}
      </div>
    })
  }
  return <aside className="sidebar">
    <div className="brand"><img className="brand-mark" src="/favicon.svg" width={33} height={33} alt="" /><strong>fieldwork<span>.</span></strong><button className="icon" title="Collapse sidebar" onClick={props.collapse}><PanelLeftClose size={17} /></button></div>
    <div className="workspace-select"><span className="workspace-avatar">{props.workspace.name.slice(0, 1).toUpperCase()}</span><select aria-label="Workspace" value={props.workspace.id} onChange={event => event.target.value ? props.selectWorkspace(event.target.value) : props.addWorkspace()}>{props.workspaces.map(workspace => <option value={workspace.id} key={workspace.id}>{workspace.name}</option>)}<option value="">＋ New workspace</option></select><ChevronsUpDown size={14} /></div>
    <button className="search-button" onClick={props.search}><Search size={16} /> Search <kbd><Command size={11} /> K</kbd></button>
    <nav aria-label="Project pages" className="page-nav"><div className="smart-links">
      {([{ id: 'today', label: 'Today', Icon: Sunrise }, { id: 'upcoming', label: 'Upcoming', Icon: CalendarDays }] as const).map(({ id, label, Icon }) =>
        <button key={id} className={props.smart === id ? 'selected' : ''} aria-current={props.smart === id ? 'page' : undefined} onClick={() => props.openSmart(id)}>
          <Icon size={17}/><span>{label}</span><span className="count">{props.smartCounts[id]}</span>
        </button>)}
    </div><div className="nav-heading"><span>Pages</span><button className="icon" title="New page" onClick={() => props.addPage()}><Plus size={16} /></button></div>{tree(null, 0)}
      {active?.item.kind === 'page' && <div className="root-drop" data-drop-zone="root" data-drop-id={props.workspace.id}
        data-drop-position={destination?.zone === 'root' ? 'inside' : undefined}>Move to top level</div>}
    </nav>
    <div className="sidebar-footer"><button onClick={props.settings}><Settings size={17} /> Settings</button><button onClick={props.theme}>{props.dark ? <Sun size={17} /> : <Moon size={17} />} {props.dark ? 'Light mode' : 'Dark mode'}</button></div>
  </aside>
}
