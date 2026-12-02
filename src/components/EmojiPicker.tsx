import { useState } from 'react'
import Dialog from './Dialog'

const choices = ['📄', '📁', '🗂️', '✨', '🌿', '🎯', '📌', '📝', '📚', '🧠', '🔎', '🎨', '💻', '⚙️', '🚀', '🏠', '💼', '💡', '🌍', '🗓️', '☀️', '🌙', '🎵', '💚']

export default function EmojiPicker({ value, save, close }: { value: string; save: (emoji: string) => void; close: () => void }) {
  const [emoji, setEmoji] = useState(value)
  return <Dialog title="Page icon" close={close}><div className="editor">
    <div className="emoji-choices" aria-label="Emoji choices">{choices.map(item =>
      <button className="emoji-choice" key={item} aria-label={'Use ' + item} aria-pressed={item === value} onClick={() => save(item)}>{item}</button>)}</div>
    <form className="emoji-input" onSubmit={event => { event.preventDefault(); if (emoji.trim()) save(emoji.trim()) }}>
      <label>Custom emoji<input value={emoji} maxLength={24} onChange={event => setEmoji(event.target.value)} /></label>
      <button className="button primary" disabled={!emoji.trim()}>Use icon</button>
    </form>
  </div></Dialog>
}
