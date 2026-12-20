import { tagColors, type TagColor, type Task } from '../types'

export const tagKey = (name: string) => name.trim().toLocaleLowerCase()
export const validTagColor = (value: unknown): value is TagColor => tagColors.some(color => color === value)
export function tagName(name: string) {
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, 40)
  return ['__proto__', 'constructor', 'prototype'].includes(tagKey(clean)) ? '' : clean
}

export function uniqueTags(names: string[]) {
  const values = new Map<string, string>()
  for (const raw of names) {
    const name = tagName(raw)
    if (name && !values.has(tagKey(name))) values.set(tagKey(name), name)
  }
  return [...values.values()]
}

export function allTags(tasks: Task[], colors: Record<string, TagColor>) {
  return uniqueTags([...tasks.flatMap(task => task.tags), ...Object.keys(colors)]).sort((a, b) => a.localeCompare(b))
}

export function colorForTag(name: string, colors: Record<string, TagColor>): TagColor {
  const key = tagKey(name)
  if (Object.hasOwn(colors, key)) return colors[key]
  if (key === 'design') return 'blue'
  if (key === 'content') return 'amber'
  if (key === 'research') return 'violet'
  return 'emerald'
}

export function takeTagTokens(text: string, keep: (name: string) => boolean = () => false) {
  const names: string[] = []
  const title = text.replace(/(^|\s)#(?:"([^"]+)"|([^\s#"!]+))/g, (raw, _prefix, quoted?: string, plain?: string) => {
    const name = quoted ?? plain ?? ''
    if (keep(name)) return raw
    names.push(name)
    return ' '
  })
  return { title, tags: uniqueTags(names) }
}
