import { primaryViews } from './navigation'
import { canWrite, deviceKey } from '../lib/device'
import { colorForTag, tagKey } from '../utils/tags'
import WorkspaceSwitcher from './WorkspaceSwitcher'
import { useEffect, useState, type ReactNode } from 'react'
import { Star, ChevronDown, ChevronRight, Command, GripVertical, Moon, PanelLeftClose, Plus, Search, Settings, Sun } from 'lucide-react'
import type { HoldDrag } from '../hooks/useHoldDrag'
import type { Page, SmartView, TagColor, Workspace } from '../types'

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
  renameWorkspace: (workspace: Workspace) => void
  deleteWorkspace: (workspace: Workspace) => void
  search: () => void
  settings: () => void
  theme: () => void
  collapse: () => void
  drag: HoldDrag
  smart: SmartView | null
  smartCounts: Partial<Record<SmartView, number>>
  tags: string[]
  colors: Record<string, TagColor>
  activeTag: string
  openTag: (name: string) => void
  addTag: () => void
  favorite: (page: Page) => void
  openSmart: (view: SmartView) => void
}

const navKey = 'fieldwork-navigation'
function readNav(workspace: string) {
  try {
    const saved = JSON.parse(localStorage.getItem(deviceKey(navKey)) ?? '[]')
    if (Array.isArray(saved)) {
      const row = saved.find(v => v?.workspace === workspace)
      if (row && [row.closed, row.sections, row.recent].every(a => Array.isArray(a) && a.every(i => typeof i === 'string'))) return row
    }
  } catch { /* Device preferences are optional. */ }
  return { closed: [], sections: [], recent: [] }
}

export default function Sidebar(props: Props) {
  const workspace = props.workspace.id
  const [initial] = useState(() => readNav(workspace))
  const [closed, setClosed] = useState<string[]>(initial.closed)
  const [sections, setSections] = useState<string[]>(initial.sections)
  const [recent, setRecent] = useState<string[]>(initial.recent.slice(0, 5))
  useEffect(() => {
    const id = props.pageId
    if (id) setRecent(ids => ids[0] === id ? ids : [id, ...ids.filter(i => i !== id)].slice(0, 5))
  }, [props.pageId])
  useEffect(() => {
    try {
      if (!canWrite()) return
      const key = deviceKey(navKey)
      const rows = JSON.parse(localStorage.getItem(key) ?? '[]')
      const others = Array.isArray(rows) ? rows.filter(row => row?.workspace !== workspace) : []
      localStorage.setItem(key, JSON.stringify([...others, { workspace, recent, closed, sections }]))
    } catch { /* Retain the current navigation state in memory. */ }
  }, [workspace, recent, closed, sections])

  function group(label: string, children: ReactNode, add?: () => void) {
    const expanded = !sections.includes(label)
    const expand = () => setSections(sections.filter(item => item !== label))
    return <section className="nav-section">
      <div className="nav-heading">
        <button aria-expanded={expanded} aria-controls={'nav-' + label} onClick={expanded ? () => setSections([...sections, label]) : expand}>
          {label}<ChevronDown size={14}/>
        </button>
        {add && <button className="icon" title={label === 'Tags' ? 'New tag' : 'New folder'} onClick={() => { expand(); add() }}><Plus size={16}/></button>}
      </div>
      <div className="nav-fold" id={'nav-' + label} inert={!expanded}><div>{children}</div></div>
    </section>
  }
  function star(page: Page) {
    return <button className="icon nav-star" data-no-drag aria-pressed={!!page.favorite}
      title={(page.favorite ? 'Unfavorite ' : 'Favorite ') + page.name} onClick={() => props.favorite(page)}>
      <Star size={14} fill={page.favorite ? 'currentColor' : 'none'}/>
    </button>
  }
  function shortcuts(items: Page[], empty: string) {
    return items.length ? items.map(page => <div key={page.id} className={'page-row shortcut' + (page.id === props.pageId ? ' selected' : '')}>
      <button className="page-link" title={page.name} onClick={() => props.selectPage(page.id)}><span>{page.emoji}</span><span>{page.name}</span></button>
      {star(page)}
    </div>) : <p className="nav-hint">{empty}</p>
  }
  const { active, source } = props.drag
  const destination = active?.target
  const hoverFolder = destination?.zone === 'page' && (active?.item.kind === 'task' || destination.position === 'inside') ? destination.id : ''
  useEffect(() => {
    if (!hoverFolder || !closed.includes(hoverFolder)) return
    const timeout = window.setTimeout(() => setClosed(items => items.filter(id => id !== hoverFolder)), 500)
    return () => window.clearTimeout(timeout)
  }, [hoverFolder, closed])

  const children = new Map<string | null, Page[]>()
  for (const page of props.pages) {
    const siblings = children.get(page.parentId) ?? []
    siblings.push(page)
    children.set(page.parentId, siblings)
  }
  function tree(parentId: string | null, depth: number) {
    return (children.get(parentId) ?? []).map(page => {
      const hasChildren = children.has(page.id)
      const expanded = !closed.includes(page.id)
      const drop = destination?.zone === 'page' && destination.id === page.id ? (active?.item.kind === 'task' ? 'inside' : destination.position) : undefined
      return <div key={page.id}>
        <div className={'page-row ' + (props.pageId === page.id ? 'selected' : '')} style={{ paddingInlineStart: 5 + Math.min(depth, 8) * 11 }} data-drop-zone="page" data-drop-id={page.id} data-drop-position={drop}
          data-drag-source={active?.item.kind === 'page' && active.item.id === page.id || undefined}
          {...source({ kind: 'page', id: page.id, title: page.name })}>
          <span className="page-grip" aria-hidden="true"><GripVertical size={14} /></span>
          {hasChildren ? <button className="icon tree-toggle" data-no-drag title={expanded ? 'Collapse ' + page.name : 'Expand ' + page.name} aria-expanded={expanded} onClick={() => setClosed(expanded ? [...closed, page.id] : closed.filter(id => id !== page.id))}>{expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}</button> : <span className="tree-spacer" />}
          <button className="page-link" aria-current={props.pageId === page.id ? 'page' : undefined} onClick={() => props.selectPage(page.id)}><span aria-hidden="true">{page.emoji}</span><span>{page.name}</span></button>
          {star(page)}
          <button className="icon child-add" data-no-drag title={'Add subpage to ' + page.name} onClick={() => { setClosed(closed.filter(id => id !== page.id)); props.addPage(page.id) }}><Plus size={14} /></button>
        </div>
        {hasChildren && expanded && tree(page.id, depth + 1)}
      </div>
    })
  }
  return <aside className="sidebar">
    <div className="brand"><img className="brand-mark" src="/favicon.svg" width={33} height={33} alt="" /><strong>fieldwork<span>.</span></strong><button className="icon" title="Collapse sidebar" onClick={props.collapse}><PanelLeftClose size={17} /></button></div>
    <WorkspaceSwitcher workspace={props.workspace} workspaces={props.workspaces} select={props.selectWorkspace} add={props.addWorkspace} rename={props.renameWorkspace} remove={props.deleteWorkspace}/>
    <button className="search-button" onClick={props.search}><Search size={16} /> Search <kbd><Command size={11} /> K</kbd></button>
    <nav aria-label="Project pages" className="page-nav"><div className="smart-links">
      {(Object.keys(primaryViews) as SmartView[]).map(id => {
        const { Icon, label } = primaryViews[id]
        const selected = props.smart === id && !props.activeTag
        return <button key={id} className={selected ? 'selected' : ''} aria-current={selected ? 'page' : undefined} onClick={() => props.openSmart(id)}>
          <Icon size={17}/><span>{label}</span>{props.smartCounts[id] !== undefined && <span className="count">{props.smartCounts[id]}</span>}
        </button>
      })}
    </div>
      {group('Favorites', shortcuts(props.pages.filter(p => p.favorite), 'Star a page to pin it here.'))}
      {group('Recent', shortcuts(recent.flatMap(id => props.pages.filter(p => p.id === id)), 'Recently opened pages appear here.'))}
      {group('Folders', tree(null, 0), () => props.addPage())}
      {group('Tags', props.tags.length ? props.tags.map(tag =>
        <button className="nav-tag" key={tagKey(tag)} aria-pressed={tagKey(tag) === tagKey(props.activeTag)} onClick={() => props.openTag(tag)}>
          <i data-color={colorForTag(tag, props.colors)}/><span>{tag}</span>
        </button>) : <p className="nav-hint">Create a tag to group tasks.</p>, props.addTag)}
      {active?.item.kind === 'page' && <div className="root-drop" data-drop-zone="root" data-drop-id={props.workspace.id}
        data-drop-position={destination?.zone === 'root' ? 'inside' : undefined}>Move to top level</div>}
    </nav>
    <div className="sidebar-footer"><button onClick={props.settings}><Settings size={17} /> Settings</button><button onClick={props.theme}>{props.dark ? <Sun size={17} /> : <Moon size={17} />} {props.dark ? 'Light mode' : 'Dark mode'}</button></div>
  </aside>
}
