import { useEffect, useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import type { CloudSync } from '../hooks/useCloudSync'
import { accountCode, isAccountCode, supabase } from '../lib/supabase'
import * as Sentry from '@sentry/react'

export default function AccountSettings({ sync, hideTitle = false }: { sync: CloudSync; hideTitle?: boolean }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [mode, setMode] = useState<'signin'|'signup'|'otp'>('signin')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState(false)
  const accountLinked = isAccountCode(sync.code)
  const ownLink = user && sync.code === accountCode(user.id)

  useEffect(() => {
    void supabase?.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setReady(true) }).catch(error => { console.warn('Unable to restore account session.', error); Sentry.captureException(error); setUser(null); setReady(true) })
    const listener = supabase?.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      setReady(true)
    })
    return () => listener?.data.subscription.unsubscribe()
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!supabase || busy) return
    setBusy(true)
    setNotice('')
    try {
      if (mode === 'otp' && sentTo) {
        const { error } = await supabase.auth.verifyOtp({ email: sentTo, token: token.trim(), type: 'email' })
        if (error) throw new Error('The code could not be verified. Check it or request a new one.')
        setToken('')
        setSentTo('')
      } else if (mode === 'otp') {
        const address = email.trim()
        const { error } = await supabase.auth.signInWithOtp({ email: address, options: { shouldCreateUser: true } })
        if (error) throw new Error('Could not send an email code. Check the address and try again shortly.')
        setSentTo(address)
      } else {
        const address = email.trim()
        const result = mode === 'signin'
          ? await supabase.auth.signInWithPassword({ email: address, password })
          : await supabase.auth.signUp({ email: address, password, options: { emailRedirectTo: window.location.origin } })
        if (result.error) throw new Error(mode === 'signin' ? 'Invalid email or password.' : 'Could not create the account. Check your details and try again.')
        if (mode === 'signup') setNotice('Check your email to confirm your account.')
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Account sign-in is unavailable.')
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    if (!supabase || busy || sync.busy) return
    if (!window.confirm('Sign out and clear this device’s workspace, including unsynced changes? Export a backup first to keep local edits.')) return
    setBusy(true)
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' })
      if (error) throw error
      setNotice('Signed out.')
    } catch {
      setNotice('Could not sign out. Try again when online.')
    } finally {
      setBusy(false)
    }
  }

  async function google() { if (!supabase || busy) return; setBusy(true); setNotice(''); const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin, scopes: 'openid email profile', queryParams: { prompt: 'select_account' } } }); if (error) setNotice('Could not continue with Google. Try again shortly.'); setBusy(false) }
  async function resetPassword() { if (!supabase || !email.trim()) { setNotice('Enter your email address first.'); return }; setBusy(true); const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin }); setNotice(error ? 'Could not send a reset email.' : 'Check your email for a password reset link.'); setBusy(false) }
  async function resendCode() { if (!supabase || !sentTo) return; setBusy(true); setNotice(''); const { error } = await supabase.auth.signInWithOtp({ email: sentTo, options: { shouldCreateUser: true } }); setNotice(error ? 'Could not resend the code. Please wait a moment and try again.' : 'A new sign-in code was sent. Check your inbox and spam folder.'); setBusy(false) }
  if (!supabase) return <section>{!hideTitle && <h3>Account</h3>}<p>Email sign-in is unavailable on this version of Fieldwork. Your workspace is saved on this device.</p></section>
  return <section>
    {!hideTitle && <h3>Account</h3>}
    {!ready ? <p>Checking sign-in…</p> : user ? <>
      <div className="account-identity">{user.user_metadata?.avatar_url ? <img src={user.user_metadata.avatar_url} alt="" /> : <span>{(user.user_metadata?.full_name || user.email || '?').slice(0, 1).toUpperCase()}</span>}<p>{user.user_metadata?.full_name || user.email}</p></div>
      {!sync.code && <div>
        <p>{confirm ? 'If this account has no cloud workspace, this device’s workspace will be uploaded. Otherwise you can choose which copy to keep.' : 'Use the same email address on each device to sync your tasks.'}</p>
        <button className="button primary" disabled={busy || sync.busy || !sync.canSync} onClick={() => {
          if (!confirm) { setConfirm(true); return }
          setConfirm(false)
          void sync.connectAccount(user.id)
        }}>{confirm ? 'Confirm account sync' : 'Enable account sync'}</button>
      </div>}
      {ownLink && <p>This workspace is linked to your account.</p>}
      {accountLinked && !ownLink && <p>This device is linked to a different account. Export a backup and disconnect the old link before switching accounts.</p>}
      {sync.code && !accountLinked && <p>Disconnect private-code sync below before switching this workspace to your account.</p>}
      <button className="button secondary" disabled={busy || sync.busy} onClick={() => void signOut()}>Sign out</button>
    </> : <form className="sync-pair" onSubmit={submit}>
      <button type="button" className="button secondary" disabled={busy} onClick={() => void google()}>Continue with Google</button><div className="auth-divider"><span>or</span></div>
      <div className="auth-tabs"><button type="button" className={mode === 'signin' ? 'selected' : ''} onClick={() => setMode('signin')}>Sign in</button><button type="button" className={mode === 'signup' ? 'selected' : ''} onClick={() => setMode('signup')}>Create account</button><button type="button" className={mode === 'otp' ? 'selected' : ''} onClick={() => setMode('otp')}>Email code</button></div>
      {mode === 'otp' && sentTo ? <>
        <label htmlFor="account-otp">Code sent to {sentTo}</label>
        <div className="sync-code"><input id="account-otp" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6,10}" required value={token} onChange={event => setToken(event.target.value)} />
          <button className="button primary" disabled={busy}>Verify code</button></div>
        <div className="auth-code-actions"><button type="button" className="button secondary" disabled={busy} onClick={() => void resendCode()}>Resend code</button><button type="button" className="button secondary" disabled={busy} onClick={() => { setSentTo(''); setToken(''); setNotice('') }}>Change email</button></div>
      </> : <>
        <label htmlFor="account-email">Email address</label>
        <input id="account-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
        {mode === 'otp' ? <button className="button primary" disabled={busy}>Send sign-in code</button> : <><label htmlFor="account-password">Password</label><input id="account-password" type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required minLength={6} value={password} onChange={event => setPassword(event.target.value)} /><button className="button primary" disabled={busy}>{mode === 'signin' ? 'Sign in' : 'Create account'}</button>{mode === 'signin' && <button type="button" className="button secondary" disabled={busy} onClick={() => void resetPassword()}>Forgot password?</button>}</>}
      </>}
    </form>}
    {notice && <p role="status">{notice}</p>}
  </section>
}
