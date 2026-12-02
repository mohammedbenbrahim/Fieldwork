import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function useInstallPrompt() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null)
  const [installed, setInstalled] = useState(() => matchMedia('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone))
  useEffect(() => {
    function capture(event: Event) {
      event.preventDefault()
      setPrompt(event as InstallPrompt)
    }
    function onInstalled() { setInstalled(true); setPrompt(null) }
    addEventListener('beforeinstallprompt', capture)
    addEventListener('appinstalled', onInstalled)
    return () => {
      removeEventListener('beforeinstallprompt', capture)
      removeEventListener('appinstalled', onInstalled)
    }
  }, [])
  return {
    available: Boolean(prompt) && !installed,
    iosTip: !installed && (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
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
      : <p>In Safari, tap Share → Add to Home Screen.</p>}
  </section>
}
