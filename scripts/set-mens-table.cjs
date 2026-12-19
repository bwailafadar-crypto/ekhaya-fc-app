// Overwrites the men's league standings with the official table. node scripts/set-mens-table.cjs (WRITE=1)
// Source: official FDH Bank Premiership table after the 06-12-2026 round.
// Positions 1-16 are set explicitly, and only men's rows are touched (squad != women),
// so the men's and women's tables are never merged.
const os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app'); const { getFirestore, FieldValue } = require('firebase-admin/firestore')
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json'),'utf8'))) })
const db=getFirestore(); const note=(t)=>console.log(process.env.GITHUB_ACTIONS?`::notice::${t}`:t)
const WRITE=process.env.WRITE==='1'
// form is stored oldest-first (newest last) — exactly as shown with newest on the right.
// id: [pos, P, W, D, L, GF, GA, PTS, form(oldest-first)]
const T={
 'big-bullets':[1,23,15,7,1,35,12,52],
 'silver-strikers':[2,23,13,7,3,36,17,46],
 'mighty-wanderers':[3,24,12,7,5,38,18,43],
 'blue-eagles':[4,23,12,3,8,32,25,39],
 'ekhaya-fc':[5,24,9,9,6,25,19,36],
 'mitundu-baptist':[6,24,7,11,6,21,21,32],
 'masters-fc':[7,24,8,6,10,26,28,30],
 'civo-united':[8,24,8,6,10,16,19,30],
 'chitipa-united':[9,23,8,6,9,14,23,30],
 'red-lions':[10,24,7,8,9,19,21,29],
 'moyale-barracks':[11,23,6,9,8,23,27,27],
 'mafco':[12,24,7,6,11,22,30,27],
 'creck-sporting':[13,23,6,6,11,19,24,24],
 'kamuzu-barracks':[14,24,5,6,13,21,32,21],
 'dedza-dynamos':[15,23,4,9,10,15,30,21],
 'karonga-united':[16,23,4,8,11,19,34,20],
}
;(async()=>{
  const batch=db.batch(); let n=0
  for(const [id,[pos,P,W,D,L,GF,GA,PTS]] of Object.entries(T)){
    const ref=db.doc(`standings/${id}`); const snap=await ref.get()
    if(!snap.exists){note(`MISSING standings doc: ${id}`);continue}
    if((snap.data().squad ?? 'men') === 'women'){note(`SKIP (women): ${id}`);continue}
    const prev=snap.data().position ?? pos
    const data={ position:pos, previousPosition:prev, played:P, won:W, drawn:D, lost:L, goalsFor:GF, goalsAgainst:GA, goalDifference:GF-GA, points:PTS, updatedAt:FieldValue.serverTimestamp() }
    note(`${pos}. ${snap.data().team}: P${P} ${W}-${D}-${L} ${GF}:${GA} GD${GF-GA} ${PTS}pts`)
    if(WRITE) batch.set(ref,data,{merge:true}); n++
  }
  if(WRITE){await batch.commit(); note(`Saved ${n} men's rows (positions 1-16).`)} else note('DRY RUN (WRITE=1 to save)')
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
