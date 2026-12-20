import { useEffect, useState } from 'react'
import { Download, Share, X } from 'lucide-react'

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function isStandalone() {
  return matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
}

export function useInstallPrompt() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null)
  const [installed, setInstalled] = useState(false)
  const [standalone, setStandalone] = useState(isStandalone)
  useEffect(() => {
    function capture(event: Event) {
      event.preventDefault()
      setPrompt(event as InstallPrompt)
    }
    function onInstalled() { setInstalled(true); setPrompt(null) }
    const display = matchMedia('(display-mode: standalone)')
    const updateDisplay = () => setStandalone(isStandalone())
    display.addEventListener('change', updateDisplay)
    addEventListener('beforeinstallprompt', capture)
    addEventListener('appinstalled', onInstalled)
    return () => {
      display.removeEventListener('change', updateDisplay)
      removeEventListener('beforeinstallprompt', capture)
      removeEventListener('appinstalled', onInstalled)
    }
  }, [])
  return {
    available: Boolean(prompt) && !installed && !standalone,
    iosTip: !installed && !standalone && /Safari\//.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent) && (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)),
    async install() {
      if (!prompt) return
      setPrompt(null)
      try {
        const { outcome } = await prompt.prompt()
        if (outcome === 'accepted') setInstalled(true)
      } catch {
        // A browser can invalidate a previously offered install prompt.
      }
    },
  }
}

export default function InstallSettings({ install }: { install: ReturnType<typeof useInstallPrompt> }) {
  if (!install.available && !install.iosTip) return null
  return <section><h3>Install Fieldwork</h3>
    {install.available ? <button className="button secondary" onClick={() => void install.install()}><Download size={16} /> Install App</button>
      : <p>Tap Share → Add to Home Screen.</p>}
  </section>
}

const dismissedKey = 'pwa_install_dismissed'
const seenKey = 'pwa_install_seen'
const compactScreen = '(max-width: 1024px)'

function alreadyShown() {
  try {
    return localStorage.getItem(dismissedKey) === 'true' || localStorage.getItem(seenKey) === 'true'
  } catch {
    return false
  }
}

function remember(key: string) {
  try { localStorage.setItem(key, 'true') } catch { /* Private browsing may block storage. */ }
}

export function InstallBanner({ install, blocked }: {
  install: ReturnType<typeof useInstallPrompt>
  blocked: boolean
}) {
  const [phase, setPhase] = useState<'waiting' | 'open' | 'closing' | 'closed'>(() => alreadyShown() ? 'closed' : 'waiting')
  const [compact, setCompact] = useState(() => matchMedia(compactScreen).matches)
  const [ready, setReady] = useState(false)
  const eligible = compact && !blocked && (install.available || install.iosTip)

  useEffect(() => {
    if (phase === 'closed') return
    const media = matchMedia(compactScreen)
    const resize = () => setCompact(media.matches)
    const storage = (event: StorageEvent) => {
      if ((event.key === dismissedKey || event.key === seenKey) && event.newValue === 'true') setPhase('closed')
    }
    const timer = window.setTimeout(() => setReady(true), 2500)
    media.addEventListener('change', resize)
    window.addEventListener('storage', storage)
    return () => {
      clearTimeout(timer)
      media.removeEventListener('change', resize)
      window.removeEventListener('storage', storage)
    }
  }, [phase === 'closed'])

  useEffect(() => {
    if (phase === 'waiting' && ready && eligible) {
      if (alreadyShown()) return setPhase('closed')
      remember(seenKey)
      setPhase('open')
    }
    if (phase === 'closing') {
      const timer = window.setTimeout(() => setPhase('closed'), 230)
      return () => clearTimeout(timer)
    }
  }, [phase, ready, eligible])

  function dismiss() {
    remember(dismissedKey)
    setPhase('closing')
  }

  if (!compact || blocked || phase === 'closed' || phase === 'waiting' || (!eligible && phase !== 'closing')) return null
  return <aside className="install-banner" aria-labelledby="install-title" data-phase={phase} inert={phase === 'closing'}>
    <img src="/icon-192.png" alt="" width="46" height="46" />
    <div>
      <h2 id="install-title">Install Fieldwork</h2>
      <p>Faster access, full-screen focus, and offline support.</p>
    </div>
    <button className="icon" aria-label="Close install prompt" onClick={dismiss}><X size={18}/></button>
    {install.iosTip && !install.available && <p className="install-tip">
      Tap the Share icon <Share size={17} aria-hidden="true"/> below, then select <strong>Add to Home Screen</strong>.
    </p>}
    <div className="install-actions">
      <button onClick={dismiss}>Not now</button>
      {install.available && <button className="button primary" onClick={() => {
        setPhase('closing')
        void install.install()
      }}><Download size={16}/> Install</button>}
    </div>
  </aside>
}
