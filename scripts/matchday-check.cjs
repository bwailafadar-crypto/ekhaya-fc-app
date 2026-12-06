// Read-only matchday readiness check. Lists non-finished fixtures with lineup/squad
// state and flags any whose kickoff is already in the past.
const os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app')
const { getFirestore } = require('firebase-admin/firestore')
initializeApp({credential:cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json'),'utf8')))})
const db=getFirestore(); const note=t=>console.log(process.env.GITHUB_ACTIONS?`::notice::${t}`:t)
;(async()=>{
  const now=Date.now()
  const players=(await db.collection('players').get()).docs
  const nm=new Map(players.map(d=>[d.id,d.data().name]))
  const rows=(await db.collection('fixtures').get()).docs.map(d=>({id:d.id,...d.data()})).filter(f=>!f.isTest)
  const live=rows.filter(f=>f.status!=='finished').sort((a,b)=>String(a.date).localeCompare(String(b.date)))
  for(const f of live){
    const ko=Date.parse(f.date); const past=ko && ko<now
    const xi=(f.startingPlayerIds||[]).length, sub=(f.benchPlayerIds||[]).length, sq=(f.squadPlayerIds||[]).length
    note(`${past?'⚠ PAST ':''}[${f.squad??'men'}] ${f.status} · ${f.date} · ${f.home} v ${f.away} | XI=${xi} subs=${sub} squad=${sq} confirmed=${f.lineupConfirmed?'yes':'no'}`)
    if(xi>0 && xi<11) note(`   NOTE: only ${xi} starters set for ${f.home} v ${f.away}`)
  }
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
