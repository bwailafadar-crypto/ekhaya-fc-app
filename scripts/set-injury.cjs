// Sets a player's injured flag. PLAYER="name" INJURED=0|1 WRITE=1
const os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app'); const { getFirestore, FieldValue } = require('firebase-admin/firestore')
initializeApp({credential:cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json'),'utf8')))})
const db=getFirestore(); const note=t=>console.log(process.env.GITHUB_ACTIONS?`::notice::${t}`:t)
const WRITE=process.env.WRITE==='1'; const INJURED=process.env.INJURED==='1'
const NAME=process.env.PLAYER||'Alfred Chizinga'
const norm=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim(); const sur=s=>norm(s).split(' ').pop()
;(async()=>{
  const men=(await db.collection('players').get()).docs.filter(d=>(d.data().squad??'men')==='men')
  const p=men.find(d=>norm(d.data().name)===norm(NAME)) || (men.filter(d=>sur(d.data().name)===sur(NAME)).length===1?men.find(d=>sur(d.data().name)===sur(NAME)):null)
  if(!p){console.log(`::error::player "${NAME}" not found`);process.exit(1)}
  note(`${p.data().name}: injured ${p.data().injured} -> ${INJURED}`)
  if(!WRITE){note('DRY RUN (WRITE=1 to save).');return}
  await p.ref.set({ injured:INJURED, updatedAt:FieldValue.serverTimestamp() },{merge:true})
  note(`Saved: ${p.data().name} injured=${INJURED}.`)
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
