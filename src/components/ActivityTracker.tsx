// Records when each signed-in fan was last in the app and how many minutes
// they spend in it (only while the app is on screen). One small write when the
// app opens and then at most one every 5 minutes, to keep the database free.
// The superadmin sees it in Admin → Fans.
import { addDoc, collection, doc, increment, serverTimestamp, setDoc } from 'firebase/firestore'
import { useEffect, useRef } from 'react'
import { useAuth } from '../auth/AuthContext'
import { db } from '../firebase'

const TICK = 15_000
const FLUSH_SECONDS = 300
const DAY_KEY = 'ekhaya-activity-day'
const VISIT_KEY = 'ekhaya-activity-visit'

const malawiDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Blantyre' }).format(new Date())

export default function ActivityTracker() {
  const { user, profile } = useAuth()
  const uid = user && profile ? user.uid : ''
  // Kept fresh so each logged entry carries the fan's current name.
  const nameRef = useRef('')
  useEffect(() => { nameRef.current = profile?.fullName || profile?.email || 'Fan' }, [profile])

  useEffect(() => {
    if (!uid) return
    let seconds = 0
    let writing = false
    let visit = false
    try { visit = sessionStorage.getItem(VISIT_KEY) !== uid; sessionStorage.setItem(VISIT_KEY, uid) } catch { visit = true }

    async function flush() {
      if (writing) return
      const minutes = Math.floor(seconds / 60)
      if (!minutes && !visit) return
      writing = true
      const today = malawiDay()
      const wasVisit = visit
      let sameDay = false
      try { sameDay = localStorage.getItem(DAY_KEY) === `${uid}:${today}` } catch { /* storage blocked */ }
      try {
        await setDoc(doc(db, 'activity', uid), {
          lastSeenAt: serverTimestamp(), day: today,
          minutesTotal: increment(minutes), minutesToday: sameDay ? increment(minutes) : minutes,
          visits: increment(visit ? 1 : 0),
          ...(visit ? { sessionStartedAt: serverTimestamp() } : {}),
        }, { merge: true })
        seconds -= minutes * 60
        visit = false
        try { localStorage.setItem(DAY_KEY, `${uid}:${today}`) } catch { /* storage blocked */ }
        // Log each app entry as its own record (the admin access log).
        if (wasVisit) {
          try { await addDoc(collection(db, 'appEntries'), { uid, name: nameRef.current.slice(0, 80), at: serverTimestamp() }) } catch { /* ignore */ }
        }
      } catch { /* offline or too soon: kept for the next write */ } finally { writing = false }
    }

    void flush()
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      seconds += TICK / 1000
      if (seconds >= FLUSH_SECONDS) void flush()
    }, TICK)
    // Coming back to the app after 10+ minutes away counts as a new visit.
    let hiddenAt = 0
    const onHide = () => {
      if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); if (seconds >= 60) void flush(); return }
      if (hiddenAt && Date.now() - hiddenAt > 10 * 60_000) { visit = true; void flush() }
      hiddenAt = 0
    }
    document.addEventListener('visibilitychange', onHide)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onHide); void flush() }
  }, [uid])

  return null
}
