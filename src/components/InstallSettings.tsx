import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'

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
