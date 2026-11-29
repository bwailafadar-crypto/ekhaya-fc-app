// Overwrites the men's league standings with the official table. node scripts/set-mens-table.cjs (WRITE=1)
// Source: Flashscore / Super League of Malawi — standings after the 29-11-2026 round.
const os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app'); const { getFirestore, FieldValue } = require('firebase-admin/firestore')
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json'),'utf8'))) })
const db=getFirestore(); const note=(t)=>console.log(process.env.GITHUB_ACTIONS?`::notice::${t}`:t)
const WRITE=process.env.WRITE==='1'
// form given latest-first; app stores oldest-first -> reverse.
const rev=(s)=>s.split('').reverse()
// id: [pos, P, W, D, L, GF, GA, PTS, formLatestFirst]
const T={
 'big-bullets':[1,20,13,6,1,30,9,45,'WWWWW'],
 'mighty-wanderers':[2,21,11,7,3,33,14,40,'DLWDW'],
 'silver-strikers':[3,21,11,7,3,30,15,40,'DWWDW'],
 'blue-eagles':[4,21,11,2,8,31,25,35,'LLDLW'],
 'mitundu-baptist':[5,21,7,9,5,20,18,30,'DWDWD'],
 'ekhaya-fc':[6,21,7,8,6,21,17,29,'WDLWD'],
 'chitipa-united':[7,21,8,5,8,14,20,29,'DWLDL'],
 'red-lions':[8,21,7,7,7,18,18,28,'WWLLD'],
 'masters-fc':[9,21,7,5,9,23,23,26,'LLLDW'],
 'moyale-barracks':[10,20,6,7,7,20,23,25,'LWDLL'],
 'civo-united':[11,21,6,6,9,12,18,24,'DDDLD'],
 'creck-sporting':[12,21,5,5,11,15,23,20,'WLDWL'],
 'mafco':[13,21,5,5,11,16,26,20,'DWWLL'],
 'dedza-dynamos':[14,20,4,8,8,13,25,20,'LLDDW'],
 'karonga-united':[15,21,4,7,10,18,32,19,'LDLDL'],
 'kamuzu-barracks':[16,20,4,6,10,17,25,18,'DWDDL'],
}
;(async()=>{
  const batch=db.batch(); let n=0
  for(const [id,[pos,P,W,D,L,GF,GA,PTS,form]] of Object.entries(T)){
    const ref=db.doc(`standings/${id}`); const snap=await ref.get()
    if(!snap.exists){note(`MISSING standings doc: ${id}`);continue}
    const prev=snap.data().position ?? pos
    const data={ position:pos, previousPosition:prev, played:P, won:W, drawn:D, lost:L, goalsFor:GF, goalsAgainst:GA, goalDifference:GF-GA, points:PTS, form:rev(form), updatedAt:FieldValue.serverTimestamp() }
    note(`${pos}. ${snap.data().team}: P${P} ${W}-${D}-${L} ${GF}:${GA} GD${GF-GA} ${PTS}pts`)
    if(WRITE) batch.set(ref,data,{merge:true}); n++
  }
  if(WRITE){await batch.commit(); note(`Saved ${n} men's rows.`)} else note('DRY RUN (WRITE=1 to save)')
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
