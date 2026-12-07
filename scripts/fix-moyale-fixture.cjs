// De-duplicates the Moyale v Ekhaya fixture: keeps ONE, set to the official
// Sun 13 Dec 2026 2:30pm at Mzuzu Stadium, deletes any other copy. WRITE=1.
const os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app'); const { getFirestore, FieldValue } = require('firebase-admin/firestore')
initializeApp({credential:cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json'),'utf8')))})
const db=getFirestore(); const note=t=>console.log(process.env.GITHUB_ACTIONS?`::notice::${t}`:t)
const WRITE=process.env.WRITE==='1'
const KEEP_ID='2026-12-13-moyale-barracks-v-ekhaya-fc'
;(async()=>{
  const all=(await db.collection('fixtures').get()).docs.map(d=>({id:d.id,ref:d.ref,...d.data()}))
  const rows=all.filter(f=>f.status!=='finished' && /moyale/i.test(`${f.home} ${f.away}`) && /ekhaya/i.test(`${f.home} ${f.away}`))
  note(`Found ${rows.length} Moyale v Ekhaya fixture(s): ${rows.map(f=>`${f.id}@${f.date}`).join(' | ')}`)
  const keep = rows.find(f=>f.id===KEEP_ID) || rows[0]
  if(!keep){ console.log('::error::no Moyale v Ekhaya fixture found'); process.exit(1) }
  const dupes = rows.filter(f=>f.id!==keep.id)
  note(`KEEP ${keep.id} (set Sun 13 Dec 14:30, Mzuzu) ; DELETE ${dupes.map(d=>d.id).join(', ')||'(none)'}`)
  if(!WRITE){note('DRY RUN (WRITE=1 to apply).');return}
  await keep.ref.set({ home:'Moyale Barracks', away:'Ekhaya FC', squad:'men', competition:'FDH Bank Premiership',
    date:'2026-12-13T14:30:00+02:00', venue:'Mzuzu Stadium', status:'upcoming', updatedAt:FieldValue.serverTimestamp() },{merge:true})
  for(const d of dupes) await d.ref.delete()
  note(`Done. Kept ${keep.id}, deleted ${dupes.length} duplicate(s).`)
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
