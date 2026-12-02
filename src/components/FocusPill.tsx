import { Pause, Play, Timer, X } from 'lucide-react'

export default function FocusPill({ title, phase, seconds, paused, toggle, finish }: {
  title: string; phase: 'focus' | 'break'; seconds: number; paused: boolean; toggle: () => void; finish: () => void
}) {
  const time = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')
  return <aside className="focus-pill" aria-label="Focus timer">
    <Timer size={17} aria-hidden="true"/>
    <div className="focus-readout"><small>{phase === 'focus' ? 'Focus' : 'Break'}</small><span title={title}>{title}</span></div>
    <time>{time}</time>
    <button className="icon" title={paused ? 'Resume timer' : 'Pause timer'} onClick={toggle}>{paused ? <Play size={16}/> : <Pause size={16}/>}</button>
    <button className="icon" title="End timer" onClick={finish}><X size={17}/></button>
  </aside>
}
