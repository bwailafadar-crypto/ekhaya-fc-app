// Overwrites the men's league standings with the official table. node scripts/set-mens-table.cjs (WRITE=1)
// Source: Super League of Malawi official LOG TABLE — Week 22, Sat 05-12-2026.
// Form is NOT in the source graphic, so it is left untouched (existing value preserved).
const os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app'); const { getFirestore, FieldValue } = require('firebase-admin/firestore')
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json'),'utf8'))) })
const db=getFirestore(); const note=(t)=>console.log(process.env.GITHUB_ACTIONS?`::notice::${t}`:t)
const WRITE=process.env.WRITE==='1'
// id: [pos, P, W, D, L, GF, GA, PTS]
const T={
 'big-bullets':[1,22,14,7,1,33,11,49],
 'mighty-wanderers':[2,21,11,7,3,33,14,40],
 'silver-strikers':[3,21,11,7,3,30,15,40],
 'blue-eagles':[4,22,12,2,8,32,25,38],
 'mitundu-baptist':[5,22,7,10,5,21,18,31],
 'ekhaya-fc':[6,21,7,8,6,21,17,29],
 'chitipa-united':[7,21,8,5,8,14,20,29],
 'red-lions':[8,21,7,7,7,18,18,28],
 'masters-fc':[9,22,7,6,9,23,23,27],
 'moyale-barracks':[10,22,6,9,7,22,25,27],
 'civo-united':[11,21,6,6,9,12,18,24],
 'kamuzu-barracks':[12,22,5,6,11,20,27,21],
 'creck-sporting':[13,22,5,6,11,15,23,21],
 'mafco':[14,21,5,5,11,16,26,20],
 'dedza-dynamos':[15,21,4,8,9,13,27,20],
 'karonga-united':[16,22,4,7,11,18,33,19],
}
;(async()=>{
  const batch=db.batch(); let n=0
  for(const [id,[pos,P,W,D,L,GF,GA,PTS]] of Object.entries(T)){
    const ref=db.doc(`standings/${id}`); const snap=await ref.get()
    if(!snap.exists){note(`MISSING standings doc: ${id}`);continue}
    const prev=snap.data().position ?? pos
    const data={ position:pos, previousPosition:prev, played:P, won:W, drawn:D, lost:L, goalsFor:GF, goalsAgainst:GA, goalDifference:GF-GA, points:PTS, updatedAt:FieldValue.serverTimestamp() }
    note(`${pos}. ${snap.data().team}: P${P} ${W}-${D}-${L} ${GF}:${GA} GD${GF-GA} ${PTS}pts`)
    if(WRITE) batch.set(ref,data,{merge:true}); n++
  }
  if(WRITE){await batch.commit(); note(`Saved ${n} men's rows.`)} else note('DRY RUN (WRITE=1 to save)')
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
