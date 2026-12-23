import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { SPRITES } from './config/sprites.ts'
import './index.css'

const cssImages = {
  '--planks': SPRITES.planks,
  '--frame-panel': SPRITES.panel,
  '--frame-parchment': SPRITES.parchment,
  '--frame-slab': SPRITES.slab,
  '--frame-reel': SPRITES.reelFrame,
  '--frame-button-red': SPRITES.buttonRed,
  '--frame-button-wood': SPRITES.buttonWood,
}
for (const [name, path] of Object.entries(cssImages)) document.documentElement.style.setProperty(name, `url("${path}")`)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
