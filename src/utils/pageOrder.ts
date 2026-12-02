import type { Page } from '../types'

export type PagePlacement = 'inside' | 'before' | 'after' | 'root'

export function canMovePage(pages: Page[], sourceId: string, targetId: string, placement: PagePlacement) {
  const source = pages.find(page => page.id === sourceId)
  if (!source) return false
  if (placement === 'root') return source.workspaceId === targetId
  const target = pages.find(page => page.id === targetId)
  if (!target || target.workspaceId !== source.workspaceId) return false
  const byId = new Map(pages.map(page => [page.id, page]))
  const visited = new Set([sourceId])
  for (let cursor: Page | undefined = target; cursor; cursor = byId.get(cursor.parentId ?? '')) {
    if (visited.has(cursor.id)) return false
    visited.add(cursor.id)
  }
  return true
}

export function reorderPage(pages: Page[], sourceId: string, targetId: string, placement: PagePlacement) {
  if (!canMovePage(pages, sourceId, targetId, placement)) return pages
  const source = pages.find(page => page.id === sourceId)!
  const target = pages.find(page => page.id === targetId)
  const remaining = pages.filter(page => page.id !== sourceId)
  const parentId = placement === 'root' ? null : placement === 'inside' ? targetId : target!.parentId
  const index = placement === 'before' || placement === 'after'
    ? remaining.findIndex(page => page.id === targetId) + Number(placement === 'after')
    : remaining.length
  remaining.splice(index, 0, { ...source, parentId })
  return remaining
}
