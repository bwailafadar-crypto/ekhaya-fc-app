// Read-only. Ekhaya men: last-N matches top players (G/A, cards) + season
// yellow-card suspension watch (3 yellows = miss next game). LAST_N env (default 5).
const os = require('node:os'), path = require('node:path'), fs = require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app')
const { getFirestore } = require('firebase-admin/firestore')
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS || path.join(os.homedir(), 'ekhaya-keys', 'firebase-sa.json'), 'utf8'))) })
const db = getFirestore()
const note = (t) => console.log(process.env.GITHUB_ACTIONS ? `::notice::${t}` : t)
const N = Number(process.env.LAST_N || 5)

;(async () => {
  // Ekhaya men players + name/surname lookup (events store names, not men- ids)
  const players = {}
  const byName = {}, bySurname = {}, surnameDupe = {}
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '')
  ;(await db.collection('players').get()).forEach((d) => {
    const p = d.data()
    if ((p.squad || 'men') !== 'men') return
    const s = p.stats || {}
    players[d.id] = { name: p.name, pos: p.position, yc: s.yellowCards || 0, rc: s.redCards || 0, g: s.goals || 0, a: s.assists || 0, apps: s.appearances || 0, starts: s.starts || 0, mins: s.minutes || 0 }
    byName[norm(p.name)] = d.id
    const parts = String(p.name || '').trim().split(/\s+/)
    const sn = norm(parts[parts.length - 1])
    if (sn) { if (bySurname[sn]) surnameDupe[sn] = true; else bySurname[sn] = d.id }
  })
  // Resolve an event player to an Ekhaya men id (by men- id, full name, or unique surname); else null.
  const resolve = (id, nm) => {
    if (id && players[id]) return id
    const n = norm(nm); if (!n) return null
    if (byName[n]) return byName[n]
    const parts = String(nm).trim().split(/\s+/); const sn = norm(parts[parts.length - 1])
    if (sn && bySurname[sn] && !surnameDupe[sn]) return bySurname[sn]
    return null
  }

  // Played Ekhaya men fixtures, newest first
  const played = (await db.collection('fixtures').get()).docs.map((d) => ({ id: d.id, ...d.data() }))
    .filter((f) => (f.squad || 'men') === 'men' && /ekhaya/i.test(`${f.home} ${f.away}`) && !f.isTest)
    .filter((f) => ['finished', 'complete', 'completed', 'ft', 'fulltime'].includes(String(f.status || '').toLowerCase()) || (typeof f.homeScore === 'number' && typeof f.awayScore === 'number'))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const last = played.slice(0, N)
  const lastIds = new Set(last.map((f) => f.id))
  note(`Ekhaya men: ${played.length} played fixtures on record. Last ${last.length}:`)
  last.forEach((f) => { const home = /ekhaya/i.test(f.home); const us = home ? f.homeScore : f.awayScore; const them = home ? f.awayScore : f.homeScore; const opp = home ? f.away : f.home; note(`  ${String(f.date).slice(0, 10)}  ${opp}  (${us}-${them})`) })

  const agg = {} // last-N per player
  const bump = (id, k) => { if (!id) return; (agg[id] = agg[id] || { g: 0, a: 0, y: 0, r: 0 })[k]++ }
  const seasonY = {}, seasonR = {}

  for (const f of played) {
    const evs = (await db.collection(`fixtures/${f.id}/events`).get()).docs.map((d) => d.data())
    const inLast = lastIds.has(f.id)
    for (const e of evs) {
      if (e.kind === 'goal') {
        const scorer = resolve(e.playerId, e.playerName)
        const assist = resolve(e.assistPlayerId, e.assistPlayerName)
        if (inLast) { if (scorer) bump(scorer, 'g'); if (assist) bump(assist, 'a') }
      } else if (e.kind === 'card') {
        const pid = resolve(e.playerId, e.playerName)
        if (!pid) continue // opponent or unknown
        if (e.card === 'yellow') { seasonY[pid] = (seasonY[pid] || 0) + 1; if (inLast) bump(pid, 'y') }
        else if (e.card === 'red') { seasonR[pid] = (seasonR[pid] || 0) + 1; if (inLast) bump(pid, 'r') }
      }
    }
  }

  const name = (id) => (players[id] || {}).name || id
  const rows = Object.entries(agg).map(([id, s]) => ({ name: name(id), ...s, ga: s.g + s.a })).sort((x, y) => y.ga - x.ga || y.g - x.g)
  note(`===== TOP PLAYERS - last ${last.length} matches (G=goals A=assists) =====`)
  const scorers = rows.filter((r) => r.ga > 0)
  if (!scorers.length) note('  (no goals/assists recorded in events for these matches)')
  scorers.forEach((r) => note(`  ${r.name}: ${r.g}G ${r.a}A${r.y ? ` | ${r.y}Y` : ''}${r.r ? ` | ${r.r}R` : ''}`))

  note(`===== CARDS - last ${last.length} matches =====`)
  const cr = rows.filter((r) => r.y || r.r)
  if (!cr.length) note('  (no cards recorded in events for these matches)')
  cr.forEach((r) => note(`  ${r.name}: ${r.y}Y ${r.r}R`))

  note('===== YELLOW-CARD SUSPENSION WATCH (season total from match events; 3 = miss next game) =====')
  const yc = Object.entries(seasonY).map(([id, n]) => ({ name: name(id), n })).sort((a, b) => b.n - a.n)
  const on2 = yc.filter((r) => r.n === 2)
  const on3 = yc.filter((r) => r.n >= 3)
  note(`>> ON 2 YELLOWS (one more = suspension): ${on2.length ? on2.map((r) => r.name).join(', ') : 'none'}`)
  note(`>> ON 3+ YELLOWS: ${on3.length ? on3.map((r) => `${r.name} (${r.n})`).join(', ') : 'none'}`)
  note(`All yellows (events): ${yc.map((r) => `${r.name} ${r.n}`).join(' · ') || 'none'}`)
  const redByP = Object.entries(seasonR).map(([id, n]) => `${name(id)} ${n}`)
  note(`Reds (events): ${redByP.join(' · ') || 'none'}`)
  const statY = Object.values(players).filter((p) => p.yc > 0).map((p) => `${p.name} ${p.yc}`).sort()
  note(`Cross-check player.stats yellowCards: ${statY.join(' · ') || 'none'}`)

  // Full season stats per player (for the complete form)
  note('===== FULL SQUAD SEASON STATS =====')
  const order = { GK: 0, DEF: 1, MID: 2, FWD: 3 }
  Object.values(players).sort((a, b) => (order[a.pos] ?? 9) - (order[b.pos] ?? 9) || b.g - a.g || a.name.localeCompare(b.name))
    .forEach((p) => note(`STAT|${p.name}|${p.pos || '-'}|apps=${p.apps}|G=${p.g}|A=${p.a}|Y=${p.yc}|R=${p.rc}`))
})().catch((e) => { console.log('::error::' + e.message); process.exit(1) })
