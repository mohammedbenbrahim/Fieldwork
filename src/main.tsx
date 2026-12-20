import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import { startDevice } from './lib/device'

startDevice(() => createRoot(document.getElementById('root')!).render(<App />))
