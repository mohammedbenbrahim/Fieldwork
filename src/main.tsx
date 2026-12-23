import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import { startDevice } from './lib/device'
import { MotionConfig } from 'motion/react'
import ErrorBoundary from './components/ErrorBoundary'

startDevice(() => createRoot(document.getElementById('root')!).render(<ErrorBoundary><MotionConfig reducedMotion="user"><App /></MotionConfig></ErrorBoundary>))
