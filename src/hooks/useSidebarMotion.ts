import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'

export function useSidebarMotion(open: boolean, mobile: boolean) {
  const shell = useRef<HTMLDivElement>(null)
  const previousMode = useRef<boolean | null>(null)

  useLayoutEffect(() => {
    const panel = shell.current
    if (!panel) return
    const reset = previousMode.current !== mobile
    previousMode.current = mobile
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    // Shift the desktop layout with the panel. On phones the drawer overlays the board.
    const tween = gsap.to(panel, {
      marginLeft: mobile || open ? 0 : -panel.offsetWidth,
      xPercent: mobile && !open ? -100 : 0,
      autoAlpha: open ? 1 : 0,
      duration: reset || motion.matches ? 0 : open ? 0.4 : 0.29,
      ease: open ? 'power3.out' : 'power2.inOut',
      overwrite: 'auto',
    })
    const finish = () => { if (motion.matches) tween.progress(1) }
    motion.addEventListener('change', finish)
    return () => {
      motion.removeEventListener('change', finish)
      tween.kill()
    }
  }, [open, mobile])

  return shell
}
