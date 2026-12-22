import { Download, X } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useInstallPrompt } from './useInstallPrompt'
import { isAndroidApp } from '../utils/appShell'

const SNOOZE_KEY = 'ekhaya-install-banner-snooze'
// Dismiss only snoozes the banner — it comes back after this, so fans who tap
// away still get another chance to install the app later.
const SNOOZE_MS = 5 * 24 * 60 * 60 * 1000

function isSnoozed() {
  try {
    const until = Number(window.localStorage.getItem(SNOOZE_KEY) || 0)
    return Number.isFinite(until) && Date.now() < until
  } catch {
    return false
  }
}

export default function InstallBanner() {
  const location = useLocation()
  const { canPromptInstall, installed, promptInstall } = useInstallPrompt()
  const [snoozed, setSnoozed] = useState(isSnoozed)
  const [installing, setInstalling] = useState(false)
  const isIPhone = /iPhone|iPad|iPod/.test(navigator.userAgent)

  function snooze() {
    try {
      window.localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS))
    } catch {
      // Keep it hidden for this session when storage is unavailable.
    }
    setSnoozed(true)
  }

  async function install() {
    setInstalling(true)
    const choice = await promptInstall()
    setInstalling(false)
    if (choice === 'accepted') snooze()
  }

  if (snoozed || installed || isAndroidApp() || location.pathname === '/install') return null

  return (
    <aside className="install-banner" aria-label="Install the Ekhaya FC app">
      <span className="install-banner-icon"><Download size={18} aria-hidden="true" /></span>
      <div className="install-banner-copy">
        <strong>Get the Ekhaya FC app</strong>
        <span>{isIPhone
          ? 'Tap the Share button, then "Add to Home Screen".'
          : 'Add it to your home screen for faster access and match alerts.'}</span>
      </div>
      {canPromptInstall && <button className="install-banner-action" type="button" onClick={() => void install()} disabled={installing}>
        {installing ? 'Installing…' : 'Install'}
      </button>}
      <button className="install-banner-dismiss" type="button" onClick={snooze} aria-label="Not now">
        <X size={17} aria-hidden="true" />
      </button>
    </aside>
  )
}
