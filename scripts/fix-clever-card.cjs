// Removes Clever Mkungula's duplicate yellow card from the Ekhaya v Mighty
// Wanderers match timeline, keeping the earliest one. WRITE=1 to apply.
const os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app'); const { getFirestore } = require('firebase-admin/firestore')
initializeApp({credential:cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json'),'utf8')))})
const db=getFirestore(); const note=t=>console.log(process.env.GITHUB_ACTIONS?`::notice::${t}`:t)
const WRITE=process.env.WRITE==='1'
const FIXTURE=process.env.FIXTURE||'2026-12-06-ekhaya-fc-v-mighty-wanderers'
const isClever=e=>/clever|mkungula/i.test(`${e.playerName||''} ${e.player||''}`)
;(async()=>{
  const snap=await db.collection(`fixtures/${FIXTURE}/events`).get()
  const cards=snap.docs.filter(d=>{const e=d.data();return e.kind==='card'&&e.card==='yellow'&&isClever(e)})
    .sort((a,b)=>(a.data().minute??0)-(b.data().minute??0))
  note(`Found ${cards.length} Clever yellow-card event(s): ${cards.map(d=>d.data().minute+"'").join(', ')}`)
  if(cards.length<=1){note('Nothing to remove (1 or 0 cards).');return}
  const remove=cards.slice(1) // keep earliest, remove the rest
  note(`KEEP ${cards[0].data().minute}' ; REMOVE ${remove.map(d=>d.data().minute+"'").join(', ')}`)
  if(!WRITE){note('DRY RUN (WRITE=1 to apply).');return}
  for(const d of remove) await d.ref.delete()
  note(`Removed ${remove.length} duplicate yellow card(s). Clever now has 1 in the timeline.`)
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
