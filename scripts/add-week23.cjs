// Adds Ekhaya's Week 23 fixture: Moyale Barracks v Ekhaya FC, Sun 13 Dec 2026,
// 2:30 PM (new SULOM kick-off time), Mzuzu Stadium. WRITE=1 to save.
const os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app'); const { getFirestore, FieldValue } = require('firebase-admin/firestore')
initializeApp({credential:cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json'),'utf8')))})
const db=getFirestore(); const note=t=>console.log(process.env.GITHUB_ACTIONS?`::notice::${t}`:t)
const WRITE=process.env.WRITE==='1'
const ID='2026-12-13-moyale-barracks-v-ekhaya-fc'
const fixture={ competition:'FDH Bank Premiership', squad:'men', date:'2026-12-13T14:30:00+02:00',
  venue:'Mzuzu Stadium', round:null, home:'Moyale Barracks', away:'Ekhaya FC', status:'upcoming', updatedAt:FieldValue.serverTimestamp() }
;(async()=>{
  const ref=db.doc(`fixtures/${ID}`); const snap=await ref.get()
  if(snap.exists && snap.data().status!=='upcoming'){ console.log(`::error::${ID} already exists with status ${snap.data().status}; not overwriting`); process.exit(1) }
  note(`${snap.exists?'Updating':'Adding'} ${fixture.home} v ${fixture.away} | ${fixture.date} | ${fixture.venue}`)
  if(!WRITE){note('DRY RUN (WRITE=1 to save).');return}
  if(!snap.exists) fixture.createdAt=FieldValue.serverTimestamp()
  await ref.set(fixture,{merge:true})
  note('Saved Week 23 fixture.')
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
