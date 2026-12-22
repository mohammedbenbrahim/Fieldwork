import { GoogleGenAI, Type } from '@google/genai'

type Action = 'breakdown' | 'parse_task' | 'voice_command'
export default async function handler(req: { method?: string; body?: unknown }, res: { status: (code: number) => { json: (body: unknown) => void } }) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const origin = (req as { headers?: Record<string, string> }).headers?.origin
  if (origin && !origin.endsWith('.vercel.app') && !origin.includes('localhost')) return res.status(403).json({ error: 'Origin not allowed.' })
  const key = process.env.GEMINI_API_KEY
  if (!key) return res.status(503).json({ error: 'AI service is not configured.' })
  try {
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {})
    if (raw.length > 24_000) return res.status(413).json({ error: 'Request is too large.' })
    const body = JSON.parse(raw) as { action?: Action; payload?: Record<string, unknown> }
    if (body.action !== 'breakdown' && body.action !== 'parse_task' && body.action !== 'voice_command') return res.status(400).json({ error: 'Invalid action.' })
    const payload = body.payload ?? {}
    const text = String(payload.title ?? payload.input ?? payload.transcript ?? payload.description ?? '')
    if (text.length > 4000) return res.status(422).json({ error: 'Text input is too long.' })
    const ai = new GoogleGenAI({ apiKey: key })
    const schema = body.action === 'breakdown'
      ? { type: Type.OBJECT, properties: { subtasks: { type: Type.ARRAY, items: { type: Type.STRING } } }, required: ['subtasks'] }
      : body.action === 'parse_task' ? { type: Type.OBJECT, properties: { title: { type: Type.STRING }, priority: { type: Type.STRING, enum: ['low', 'medium', 'high'] }, dueDate: { type: Type.STRING }, folder: { type: Type.STRING } }, required: ['title'] } : { type: Type.OBJECT, properties: { reply: { type: Type.STRING }, actions: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { type: { type: Type.STRING, enum: ['create_task'] }, title: { type: Type.STRING }, folder: { type: Type.STRING }, priority: { type: Type.STRING, enum: ['low', 'medium', 'high'] }, dueDate: { type: Type.STRING }, subtasks: { type: Type.ARRAY, items: { type: Type.STRING } } }, required: ['type', 'title'] } } }, required: ['reply', 'actions'] }
    const prompt = body.action === 'breakdown'
      ? `Break this task into 3 to 5 concrete actionable subtasks. Task: ${String(body.payload?.title ?? '')}\nDescription: ${String(body.payload?.description ?? '')}`
      : body.action === 'parse_task' ? `Parse this task sentence into fields. Use an ISO date only when a due date is explicit. Choose a folder only from this list: ${JSON.stringify(body.payload?.folders ?? [])}. Input: ${String(body.payload?.input ?? '')}` : `Interpret this voice command and return create_task actions. Today is ${body.payload?.todayDate}. Choose folders only from ${JSON.stringify(body.payload?.folders ?? [])}. Transcript: ${String(body.payload?.transcript ?? '')}`
    const response = await ai.models.generateContent({ model: process.env.GEMINI_MODEL || (body.action === 'voice_command' ? 'gemini-3.5-flash-lite' : 'gemini-3.8-flash'), contents: prompt, config: { responseMimeType: 'application/json', responseSchema: schema } })
    return res.status(200).json(JSON.parse(response.text ?? '{}'))
  } catch (error) {
    const message = String(error)
    if (message.includes('429') || message.toLowerCase().includes('rate')) return res.status(429).json({ error: 'Rate limit reached. Please try again in a moment.' })
    return res.status(500).json({ error: 'Unable to reach the AI service.' })
  }
}
