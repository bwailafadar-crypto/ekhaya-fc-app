// Corrects the minute of a player's card in a fixture's timeline (e.g. a yellow
// logged in the wrong half). Dry-run reports the matching card(s); WRITE=1 sets
// the minute. Inputs via env: FIXTURE, PLAYER (name match), CARD (yellow|red),
// MINUTE (target).
const os = require('node:os'), path = require('node:path'), fs = require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app')
const { getFirestore } = require('firebase-admin/firestore')
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS || path.join(os.homedir(), 'ekhaya-keys', 'firebase-sa.json'), 'utf8'))) })
const db = getFirestore()
const note = (t) => console.log(process.env.GITHUB_ACTIONS ? `::notice::${t}` : t)
const fail = (t) => { console.log(`::error::${t}`); process.exit(1) }

const WRITE = process.env.WRITE === '1'
const FIXTURE = process.env.FIXTURE || '2026-12-13-moyale-barracks-v-ekhaya-fc'
const PLAYER = (process.env.PLAYER || 'rukura').trim()
const CARD = (process.env.CARD || 'yellow').trim()
const MINUTE = process.env.MINUTE ? Number(process.env.MINUTE) : null
const rx = new RegExp(PLAYER.split(/\s+/).map((w) => w.replace(/[^a-z0-9]/gi, '')).filter(Boolean).join('|'), 'i')

;(async () => {
  const snap = await db.collection(`fixtures/${FIXTURE}/events`).get()
  const cards = snap.docs.filter((d) => {
    const e = d.data()
    return e.kind === 'card' && e.card === CARD && rx.test(`${e.playerName || ''} ${e.player || ''} ${e.playerId || ''}`)
  }).sort((a, b) => (a.data().minute ?? 0) - (b.data().minute ?? 0))
  note(`Fixture ${FIXTURE}: found ${cards.length} ${CARD} card(s) matching "${PLAYER}": ${cards.map((d) => `${d.data().playerName || d.data().playerId}@${d.data().minute}'`).join(', ') || '(none)'}`)
  if (cards.length === 0) fail(`No ${CARD} card for "${PLAYER}" in this fixture.`)
  if (cards.length > 1) fail(`More than one ${CARD} card matches "${PLAYER}" — specify which minute to change.`)
  const d = cards[0]; const cur = d.data().minute
  if (MINUTE === null || Number.isNaN(MINUTE)) { note(`Current minute: ${cur}'. Pass MINUTE to change it.`); return }
  note(`${WRITE ? 'SET' : 'WOULD SET'} ${d.data().playerName || d.data().playerId} ${CARD} from ${cur}' to ${MINUTE}'`)
  if (!WRITE) { note('DRY RUN (WRITE=1 to apply).'); return }
  await d.ref.update({ minute: MINUTE })
  note(`Done. ${d.data().playerName || d.data().playerId}'s ${CARD} card is now at ${MINUTE}'.`)
})().catch((e) => fail(e.message))
