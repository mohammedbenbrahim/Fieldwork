import type { Nodes, Root } from 'mdast'

export function safeNoteUrl(raw: string, key: string) {
  if (key !== 'href' || !/^https?:\/\//i.test(raw) || /[\s\\]/.test(raw)) return undefined
  try {
    const url = new URL(raw)
    if (!url.username && !url.password) return url.href
  } catch { /* Invalid links render as text. */ }
  return undefined
}

// Keep existing Markdown links and code spans intact while linking plain URLs.
export function linkPlainUrls() {
  return (root: Root) => {
    function visit(node: Nodes) {
      if (node.type === 'link' || node.type === 'linkReference' || !('children' in node)) return
      const parent = node as { children: Nodes[] }
      parent.children = parent.children.flatMap(child => {
        if (child.type !== 'text') {
          visit(child)
          return [child]
        }
        const parts: Nodes[] = []
        let offset = 0
        for (const match of child.value.matchAll(/\bhttps?:\/\/[^\s<>"']+/gi)) {
          const url = match[0].replace(/[.,!?;:]+$/, '')
          if (!safeNoteUrl(url, 'href')) continue
          const index = match.index
          if (index > offset) parts.push({ type: 'text', value: child.value.slice(offset, index) })
          parts.push({ type: 'link', url, children: [{ type: 'text', value: url }] })
          offset = index + url.length
        }
        if (!offset) return [child]
        if (offset < child.value.length) parts.push({ type: 'text', value: child.value.slice(offset) })
        return parts
      })
    }
    visit(root)
  }
}
