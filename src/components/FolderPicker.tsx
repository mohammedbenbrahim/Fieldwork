import { Fragment } from 'react'
import { Check } from 'lucide-react'
import type { Page, Task, Workspace } from '../types'
import Dialog from './Dialog'

export default function FolderPicker({ task, workspaces, pages, move, close }: {
  task: Task; workspaces: Workspace[]; pages: Page[]; move: (page: Page) => void; close: () => void
}) {
  function tree(workspaceId: string, parentId: string | null, depth: number) {
    return pages.filter(page => page.workspaceId === workspaceId && page.parentId === parentId).map(page => (
      <Fragment key={page.id}>
        <button className="folder-choice" style={{ paddingInlineStart: 10 + Math.min(depth, 8) * 12 }} disabled={page.id === task.pageId} onClick={() => move(page)}>
          <span aria-hidden="true">{page.emoji}</span><span>{page.name}</span>{page.id === task.pageId && <Check size={16} aria-label="Current page" />}
        </button>
        {tree(workspaceId, page.id, depth + 1)}
      </Fragment>
    ))
  }
  return <Dialog title="Move to folder" close={close}><div className="folder-picker">
    <p>{task.title}</p>
    {workspaces.filter(workspace => pages.some(page => page.workspaceId === workspace.id)).map(workspace => <section key={workspace.id}>
      <h3>{workspace.name}</h3>{tree(workspace.id, null, 0)}
    </section>)}
  </div></Dialog>
}
