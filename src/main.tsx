import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import { startDevice } from './lib/device'
import { MotionConfig } from 'motion/react'

startDevice(() => createRoot(document.getElementById('root')!).render(<MotionConfig reducedMotion="user"><App /></MotionConfig>))
