import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import { startDevice } from './lib/device'
import { MotionConfig } from 'motion/react'
import ErrorBoundary from './components/ErrorBoundary'
import * as Sentry from '@sentry/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { Analytics } from '@vercel/analytics/react'

const sentryDsn = import.meta.env.VITE_SENTRY_DSN?.trim()
if (sentryDsn) Sentry.init({ dsn: sentryDsn, integrations: [Sentry.browserTracingIntegration()] })

startDevice(() => createRoot(document.getElementById('root')!).render(<ErrorBoundary><MotionConfig reducedMotion="user"><App /></MotionConfig><SpeedInsights /><Analytics /></ErrorBoundary>))
