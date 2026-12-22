import { lazy, Suspense } from 'react'
const HoleBackground = lazy(() => import('./animate-ui/backgrounds/hole').then(module => ({ default: module.HoleBackground })))
export default function BubbleBackground({ preset }: { preset: string }) { if (preset === 'none') return null; if (preset === 'hole') return <Suspense fallback={null}><HoleBackground className="bubble-background" /></Suspense>; return <div className={`bubble-background bubble-${preset}`} aria-hidden="true"><i/><i/><i/><i/></div> }
