import {installClientDiagnostics} from './diagnostics/clientLogs'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/global.css'
import App from './App.tsx'
import { getEntityConfigs } from './api/entityConfig'
import { initializeTheme } from './theme'

initializeTheme()
installClientDiagnostics()

getEntityConfigs().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
