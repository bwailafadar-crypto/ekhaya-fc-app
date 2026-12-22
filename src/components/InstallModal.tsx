import { Download, Plus, Share, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useInstallPrompt } from './useInstallPrompt'
import { isAndroidApp } from '../utils/appShell'

const SNOOZE_KEY = 'ekhaya-install-modal-snooze'
// If a fan taps "Maybe later" the popup comes back after this, so they keep
// getting the chance to install — but it never nags on every single open.
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000
const HIDE_ON = ['/install', '/login', '/signup', '/forgot-password']

function isSnoozed() {
  try {
    const until = Number(window.localStorage.getItem(SNOOZE_KEY) || 0)
    return Number.isFinite(until) && Date.now() < until
  } catch {
    return false
  }
}

export default function InstallModal() {
  const location = useLocation()
  const { canPromptInstall, installed, promptInstall } = useInstallPrompt()
  const [dismissed, setDismissed] = useState(isSnoozed)
  const [ready, setReady] = useState(false)
  const [installing, setInstalling] = useState(false)
  const isIPhone = /iPhone|iPad|iPod/.test(navigator.userAgent)

  // Let the app paint first, then show the popup so it feels deliberate, not jarring.
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 1200)
    return () => window.clearTimeout(timer)
  }, [])

  function snooze() {
    try {
      window.localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS))
    } catch {
      // Keep it closed for this session when storage is unavailable.
    }
    setDismissed(true)
  }

  async function install() {
    setInstalling(true)
    const choice = await promptInstall()
    setInstalling(false)
    if (choice === 'accepted') snooze()
  }

  if (!ready || dismissed || installed || isAndroidApp() || HIDE_ON.includes(location.pathname)) return null

  return (
    <div className="install-modal-backdrop" role="dialog" aria-modal="true" aria-label="Get the Ekhaya FC app" onClick={snooze}>
      <div className="install-modal" onClick={(event) => event.stopPropagation()}>
        <button className="install-modal-close" type="button" onClick={snooze} aria-label="Maybe later"><X size={18} aria-hidden="true" /></button>
        <img className="install-modal-crest" src="/pwa-icon-512.png" alt="" width={74} height={74} />
        <h2>Get the Ekhaya FC app</h2>
        <p>Add Ekhaya FC to your home screen — it opens like a real app, works offline, and keeps you on top of match day.</p>

        {canPromptInstall ? (
          <button className="install-modal-cta" type="button" onClick={() => void install()} disabled={installing}>
            <Download size={18} aria-hidden="true" /> {installing ? 'Installing…' : 'Install the app'}
          </button>
        ) : isIPhone ? (
          <ol className="install-modal-steps" aria-label="How to add to your iPhone home screen">
            <li><Share size={17} aria-hidden="true" /> Tap the <strong>Share</strong> button in Safari.</li>
            <li><Plus size={17} aria-hidden="true" /> Choose <strong>Add to Home Screen</strong>.</li>
          </ol>
        ) : (
          <ol className="install-modal-steps" aria-label="How to install the app">
            <li><span className="install-modal-dots" aria-hidden="true">⋮</span> Open your browser <strong>menu</strong>.</li>
            <li><Plus size={17} aria-hidden="true" /> Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
          </ol>
        )}

        <button className="install-modal-later" type="button" onClick={snooze}>Maybe later</button>
      </div>
    </div>
  )
}
