import { useState } from 'react'
import { Copy } from 'lucide-react'
import type { CloudSync } from '../hooks/useCloudSync'
import { isAccountCode, validCode } from '../lib/supabase'

export default function CloudSettings({ sync }: { sync: CloudSync }) {
  const [input, setInput] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [copied, setCopied] = useState('')
  const code = input.trim().toLowerCase()

  const accountLinked = isAccountCode(sync.code)
  const section = <section>
    <div className="section-head"><h3>{accountLinked ? 'Account sync' : 'Private sync code'}</h3><span aria-live="polite">{sync.status}</span></div>
    {!sync.configured ? <p>Cloud sync needs a Supabase project. Your work is saved on this device.</p> : !sync.signedIn ? <p>Sign in from Account to sync across devices.</p> : <>
      {!sync.canSync && <p>Resolve the browser storage warning before syncing.</p>}
      <button className="button secondary" disabled={sync.busy || !sync.canSync} onClick={() => sync.syncNow()}>Sync now</button>
      {isAccountCode(sync.code) ? <>
        <p>Sync is linked to an account. Sign in with the same email on your other devices.</p>
        <button className="button secondary" disabled={sync.busy} onClick={sync.disconnect}>Disconnect this device</button>
      </> : sync.code ? <>
        <p>Use this code only on devices signed in to the same account.</p>
        <div className="sync-code">
          <input aria-label="Private sync code" readOnly type="password" value={sync.code} onFocus={event => event.currentTarget.select()} />
          <button className="button secondary" onClick={async () => {
            try { await navigator.clipboard.writeText(sync.code); setCopied('Code copied.') }
            catch { setCopied('Select the code field to copy it manually.') }
          }}><Copy size={16} /> Copy code</button>
        </div>
        {copied && <p role="status">{copied}</p>}
        <button className="button secondary" disabled={sync.busy} onClick={() => { sync.disconnect(); setCopied(''); setInput('') }}>Disconnect this device</button>
      </> : <>
        <p>Generate a code to upload this workspace, or paste a code from a paired device.</p>
        <button className="button secondary" disabled={sync.busy || !sync.canSync} onClick={() => void sync.pair()}>Generate private sync code</button>
        <form className="sync-pair" onSubmit={event => {
          event.preventDefault()
          if (!validCode(code)) return
          if (!confirm) { setConfirm(true); return }
          setConfirm(false)
          void sync.pair(code)
        }}>
          <label htmlFor="pairing-code">Pairing code</label>
          <div className="sync-code">
            <input id="pairing-code" type="password" autoComplete="off" autoCapitalize="none" spellCheck={false} value={input} onChange={event => { setInput(event.target.value); setConfirm(false) }} />
            <button className="button secondary" disabled={sync.busy || !sync.canSync || !validCode(code)}>{confirm ? 'Replace with cloud copy' : 'Link device'}</button>
          </div>
          {confirm && <p>Pairing replaces this device’s workspace. Export a JSON backup first if you want to keep it.</p>}
        </form>
      </>}
      {sync.conflict && <div className="sync-conflict">
        <p>This device and the cloud have different workspace copies. Export a backup if you want to save the local version, then choose which version to keep.</p>
        <div className="flex flex-wrap gap-2">
          <button className="button secondary" disabled={sync.busy || !sync.canSync} onClick={() => sync.resolve(false)}>Upload this device’s copy</button>
          <button className="button secondary" disabled={sync.busy || !sync.canSync} onClick={() => sync.resolve(true)}>Use cloud copy</button>
        </div>
      </div>}
      {sync.message && <p role="status">{sync.message}</p>}
    </>}
  </section>
  return sync.signedIn && !accountLinked
    ? <details className="legacy-sync"><summary>Advanced / Legacy sync code</summary>{section}</details>
    : section

}
