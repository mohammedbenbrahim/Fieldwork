import { useState } from 'react'
import { ChevronDown, ChevronRight, ChevronsUpDown, Command, Layers3, Moon, PanelLeftClose, Plus, Search, Settings, Sun } from 'lucide-react'
import type { Page, Workspace } from '../types'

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
}

export default function Sidebar(props: Props) {
  const [closed, setClosed] = useState<string[]>([])
  function tree(parentId: string | null, depth: number) {
    return props.pages.filter(page => page.parentId === parentId).map(page => {
      const hasChildren = props.pages.some(child => child.parentId === page.id)
      const expanded = !closed.includes(page.id)
      return <div key={page.id}>
        <div className={'page-row ' + (props.pageId === page.id ? 'selected' : '')} style={{ paddingInlineStart: 5 + depth * 14 }}>
          {hasChildren ? <button className="icon tree-toggle" title={expanded ? 'Collapse ' + page.name : 'Expand ' + page.name} aria-expanded={expanded} onClick={() => setClosed(expanded ? [...closed, page.id] : closed.filter(id => id !== page.id))}>{expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}</button> : <span className="tree-spacer" />}
          <button className="page-link" aria-current={props.pageId === page.id ? 'page' : undefined} onClick={() => props.selectPage(page.id)}><span aria-hidden="true">{page.emoji}</span><span>{page.name}</span></button>
          <button className="icon child-add" title={'Add subpage to ' + page.name} onClick={() => { setClosed(closed.filter(id => id !== page.id)); props.addPage(page.id) }}><Plus size={14} /></button>
        </div>
        {hasChildren && expanded && tree(page.id, depth + 1)}
      </div>
    })
  }
  return <aside className="sidebar">
    <div className="brand"><div className="brand-mark"><Layers3 size={20} strokeWidth={2.2} /></div><strong>fieldwork<span>.</span></strong><button className="icon" title="Collapse sidebar" onClick={props.collapse}><PanelLeftClose size={17} /></button></div>
    <div className="workspace-select"><span className="workspace-avatar">{props.workspace.name.slice(0, 1).toUpperCase()}</span><select aria-label="Workspace" value={props.workspace.id} onChange={event => event.target.value ? props.selectWorkspace(event.target.value) : props.addWorkspace()}>{props.workspaces.map(workspace => <option value={workspace.id} key={workspace.id}>{workspace.name}</option>)}<option value="">＋ New workspace</option></select><ChevronsUpDown size={14} /></div>
    <button className="search-button" onClick={props.search}><Search size={16} /> Search <kbd><Command size={11} /> K</kbd></button>
    <nav aria-label="Project pages" className="page-nav"><div className="nav-heading"><span>Pages</span><button className="icon" title="New page" onClick={() => props.addPage()}><Plus size={16} /></button></div>{tree(null, 0)}</nav>
    <div className="sidebar-footer"><button onClick={props.settings}><Settings size={17} /> Settings</button><button onClick={props.theme}>{props.dark ? <Sun size={17} /> : <Moon size={17} />} {props.dark ? 'Light mode' : 'Dark mode'}</button></div>
  </aside>
}
