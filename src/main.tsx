import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './gaya.css'
import { RuangPeriksa } from './layar/RuangPeriksa.tsx'

createRoot(document.getElementById('akar')!).render(<StrictMode><RuangPeriksa /></StrictMode>)
