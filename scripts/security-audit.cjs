// Nightly security watchman. Reads the live system, records a dated audit, and
// pushes the club's admins ONLY when something needs attention (new admin
// account, site down, error spike, payments to review). Runs in GitHub Actions
// with the service account — no deploy needed. ALERT=0 to run silently.
const os = require('node:os'), path = require('node:path'), fs = require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app')
const { getFirestore, FieldValue } = require('firebase-admin/firestore')
const { getMessaging } = require('firebase-admin/messaging')
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS || path.join(os.homedir(), 'ekhaya-keys', 'firebase-sa.json'), 'utf8'))) })
const db = getFirestore()
const note = (t) => console.log(`::notice::${t}`)
const warn = (t) => console.log(`::warning::${t}`)
const APP = 'https://ekhaya-fc-app.web.app'
const PAY = 'https://ekhaya-fc-pay.netlify.app'
const since = (h) => new Date(Date.now() - h * 3600 * 1000)
const ping = async (url) => { try { return (await fetch(url, { method: 'GET' })).status } catch { return 0 } }

;(async () => {
  const today = new Date().toISOString().slice(0, 10)
  const flags = [], lines = []
  const add = (l) => { lines.push(l); note(l) }

  // 1. Admin roster + change detection (catches privilege escalation)
  const adminSnap = await db.collection('users').where('role', 'in', ['admin', 'superadmin']).get()
  const admins = adminSnap.docs.map((d) => ({ uid: d.id, role: d.get('role'), name: d.get('fullName') || d.get('email') || d.id }))
  add(`Admin accounts: ${admins.length} — ${admins.map((a) => `${a.name} [${a.role}]`).join(', ') || 'none'}`)
  const baseRef = db.doc('securityBaseline/admins')
  const base = (await baseRef.get()).data()
  const known = new Set((base && base.uids) || [])
  const newAdmins = admins.filter((a) => !known.has(a.uid))
  if (base && newAdmins.length) { flags.push(`NEW admin account(s): ${newAdmins.map((a) => a.name).join(', ')}`); warn(`RED FLAG — new admin account(s) appeared: ${newAdmins.map((a) => `${a.name} [${a.role}]`).join(', ')}`) }
  const goneAdmins = [...known].filter((u) => !admins.some((a) => a.uid === u))
  if (base && goneAdmins.length) add(`Note: ${goneAdmins.length} admin account(s) removed since last audit.`)
  await baseRef.set({ uids: admins.map((a) => a.uid), names: admins.map((a) => a.name), updatedAt: FieldValue.serverTimestamp() })

  // 2. Blocked accounts + deletion requests
  const blocked = (await db.collection('users').where('disabled', '==', true).get()).size
  add(`Blocked/disabled accounts: ${blocked}`)
  const delReq = (await db.collection('deletionRequests').get().catch(() => ({ size: 0 }))).size
  add(`Pending account-deletion requests: ${delReq}`)

  // 3. App errors in the last 24h (a spike can signal an attack or a break)
  let errCount
  try { errCount = (await db.collection('clientErrors').where('createdAt', '>=', since(24)).get()).size }
  catch { errCount = (await db.collection('clientErrors').get()).size }
  add(`App errors (last 24h): ${errCount}`)
  if (errCount > 100) { flags.push(`Error spike: ${errCount} in 24h`); warn(`RED FLAG — error spike: ${errCount} app errors in the last 24h`) }

  // 4. Payments flagged for review (possible fraud / mismatch)
  const review = (await db.collection('shopPayments').where('status', '==', 'review').get().catch(() => ({ size: 0 }))).size
  add(`Payments flagged for review: ${review}`)
  if (review > 0) flags.push(`${review} payment(s) flagged for review`)

  // 5. Sites up?
  const appCode = await ping(APP)
  const payCode = await ping(`${PAY}/`)
  add(`Sites: fan app HTTP ${appCode}, payment site HTTP ${payCode}`)
  if (appCode !== 200) { flags.push(`Fan app down (HTTP ${appCode})`); warn(`RED FLAG — fan app returned HTTP ${appCode}`) }
  if (payCode !== 200) { flags.push(`Payment site down (HTTP ${payCode})`); warn(`RED FLAG — payment site returned HTTP ${payCode}`) }

  // 6. Maintenance mode state
  const flagsDoc = (await db.doc('appConfig/flags').get()).data()
  const locked = !!(flagsDoc && flagsDoc.flags && flagsDoc.flags.appLocked)
  add(`Maintenance lock: ${locked ? 'ON' : 'off'}`)

  // Record the audit
  const status = flags.length ? 'attention' : 'ok'
  await db.doc(`securityAudits/${today}`).set({ date: today, status, flags, summary: lines, adminCount: admins.length, errors24h: errCount, at: FieldValue.serverTimestamp() })
  note(`===== AUDIT ${today}: ${status.toUpperCase()}${flags.length ? ' — ' + flags.join('; ') : ' (all clear)'} =====`)

  // Alert admins ONLY when something needs attention (no nightly noise)
  if (flags.length && process.env.ALERT !== '0') {
    const uids = admins.map((a) => a.uid)
    const tokens = []
    for (let i = 0; i < uids.length; i += 30) {
      const snap = await db.collection('pushTokens').where('uid', 'in', uids.slice(i, i + 30)).get()
      snap.forEach((d) => tokens.push(d.id))
    }
    if (tokens.length) {
      const title = '⚠️ Security audit needs attention'
      const body = flags.slice(0, 3).join(' · ').slice(0, 180)
      for (let i = 0; i < tokens.length; i += 500) {
        await getMessaging().sendEachForMulticast({ tokens: tokens.slice(i, i + 500), webpush: { notification: { title, body, icon: `${APP}/pwa-icon-192.png`, tag: 'ekhaya-audit' }, fcmOptions: { link: `${APP}/#/admin` } }, data: { title, body } }).catch(() => {})
      }
      note(`Alerted ${tokens.length} admin device(s).`)
    } else note('No admin push devices registered — alert not sent.')
  }
})().catch((e) => { console.log('::error::audit failed: ' + e.message); process.exit(1) })
