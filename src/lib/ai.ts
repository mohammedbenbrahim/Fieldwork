export async function breakdownTask(title: string, description = ''): Promise<string[]> {
  const response = await callGemini('breakdown', { title, description }) as { subtasks?: unknown }
  return Array.isArray(response.subtasks) ? response.subtasks.filter((item): item is string => typeof item === 'string').slice(0, 5) : []
}

export type ParsedTask = { title: string; priority?: 'low' | 'medium' | 'high'; dueDate?: string; folder?: string }
export async function parseNaturalLanguageTask(input: string, folders: string[]): Promise<ParsedTask> {
  return await callGemini('parse_task', { input, folders }) as ParsedTask
}

async function callGemini(action: 'breakdown' | 'parse_task', payload: Record<string, unknown>) {
  const response = await fetch('/api/gemini', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, payload }) })
  const data = await response.json() as { error?: string }
  if (!response.ok) throw new Error(data.error || 'AI request failed.')
  return data
}
