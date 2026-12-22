import { lazy, Suspense, type ReactNode } from 'react'
const HoleBackground = lazy(() => import('./animate-ui/backgrounds/hole').then(module => ({ default: module.HoleBackground })))
const Glyph = lazy(() => import('./animate-ui/backgrounds/glyph').then(m => ({ default: m.GlyphBackground })))
const Gravity = lazy(() => import('./animate-ui/backgrounds/gravity-stars').then(m => ({ default: m.GravityStarsBackground })))
const Stars = lazy(() => import('./animate-ui/backgrounds/stars').then(m => ({ default: m.StarsBackground })))
const Fireworks = lazy(() => import('./animate-ui/backgrounds/fireworks').then(m => ({ default: m.FireworksBackground })))
export default function BubbleBackground({ preset }: { preset: string }) { if (preset === 'none') return null; const backgrounds: Record<string, ReactNode> = { hole: <HoleBackground className="bubble-background" />, glyph: <Glyph className="bubble-background glyph-background" />, 'gravity-stars': <Gravity className="bubble-background" />, stars: <Stars className="bubble-background" />, fireworks: <Fireworks className="bubble-background" /> }; const background = backgrounds[preset] ?? <div className={`bubble-background bubble-${preset}`} aria-hidden="true"><i/><i/><i/><i/></div>; return <><Suspense fallback={null}>{background}</Suspense><div className="background-scrim" aria-hidden="true" /></> }
