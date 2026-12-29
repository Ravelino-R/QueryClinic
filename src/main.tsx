import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/saira-semi-condensed/latin-400.css'
import '@fontsource/saira-semi-condensed/latin-500.css'
import '@fontsource/saira-semi-condensed/latin-700.css'
import '@fontsource/kalam/latin-700.css'
import '@fontsource/sometype-mono/latin-400.css'
import './gaya.css'
import { App } from './layar/App.tsx'

createRoot(document.getElementById('akar')!).render(<StrictMode><App /></StrictMode>)
