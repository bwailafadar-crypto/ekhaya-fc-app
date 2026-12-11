// Corrections: Levison Mnyenyembe is NOT injured; Clever Mkungula has 1 yellow card (not 2).
// Matches players by name within the men's squad. WRITE=1 to save.
const os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app'); const { getFirestore, FieldValue } = require('firebase-admin/firestore')
initializeApp({credential:cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json'),'utf8')))})
const db=getFirestore(); const note=t=>console.log(process.env.GITHUB_ACTIONS?`::notice::${t}`:t)
const WRITE=process.env.WRITE==='1'
const norm=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim()
const sur=s=>norm(s).split(' ').pop()
;(async()=>{
  const men=(await db.collection('players').get()).docs.filter(d=>(d.data().squad??'men')==='men')
  const find=name=>{
    const exact=men.find(d=>norm(d.data().name)===norm(name)); if(exact) return exact
    const bySur=men.filter(d=>sur(d.data().name)===sur(name)); return bySur.length===1?bySur[0]:null
  }
  const mny=find('Levison Mnyenyembe'); const clv=find('Clever Mkungula')
  if(!mny){console.log('::error::Mnyenyembe not found');process.exit(1)}
  if(!clv){console.log('::error::Clever Mkungula not found');process.exit(1)}
  note(`Mnyenyembe: ${mny.data().name} — injured ${mny.data().injured} -> false`)
  note(`Clever: ${clv.data().name} — yellowCards ${clv.data().stats?.yellowCards} -> 1`)
  if(!WRITE){note('DRY RUN (WRITE=1 to save).');return}
  await mny.ref.set({ injured:false, updatedAt:FieldValue.serverTimestamp() },{merge:true})
  await clv.ref.set({ stats:{ yellowCards:1 }, updatedAt:FieldValue.serverTimestamp() },{merge:true})
  note('Saved: Mnyenyembe not injured; Clever 1 yellow card.')
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
