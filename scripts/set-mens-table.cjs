// Overwrites the men's league standings with the official table. node scripts/set-mens-table.cjs (WRITE=1)
// Source: official FDH Bank Premiership "Log Table - Week 23" (Sun 13-12-2026),
// full W-D-L columns. Ekhaya 2-1 Moyale already in from the live match centre.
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
 'big-bullets':[1,23,15,7,1,35,12,52,'WWDWW'],
 'silver-strikers':[2,23,13,7,3,36,17,46,'WWDWW'],
 'mighty-wanderers':[3,23,12,7,4,37,16,43,'WLDLW'],
 'blue-eagles':[4,23,12,3,8,32,25,39,'DLLWD'],
 'ekhaya-fc':[5,23,9,8,6,25,19,35,'LDWWW'],
 'mitundu-baptist':[6,23,7,10,6,21,21,31,'DWDDL'],
 'chitipa-united':[7,23,8,6,9,14,23,30,'LWDDL'],
 'red-lions':[8,23,7,8,8,19,20,29,'LWWDL'],
 'masters-fc':[9,23,7,6,10,25,28,27,'LLLDL'],
 'moyale-barracks':[10,23,6,9,8,23,27,27,'WLDDL'],
 'civo-united':[11,23,7,6,10,15,19,27,'DDDLW'],
 'creck-sporting':[12,23,6,6,11,19,24,24,'DLWDW'],
 'mafco':[13,23,6,6,11,20,29,24,'WWDLD'],
 'kamuzu-barracks':[14,23,5,6,12,21,31,21,'WDWLL'],
 'dedza-dynamos':[15,23,4,9,10,15,30,21,'LLLWD'],
 'karonga-united':[16,23,4,8,11,19,34,20,'LDLLD'],
}
;(async()=>{
  const batch=db.batch(); let n=0
  for(const [id,[pos,P,W,D,L,GF,GA,PTS,form]] of Object.entries(T)){
    const ref=db.doc(`standings/${id}`); const snap=await ref.get()
    if(!snap.exists){note(`MISSING standings doc: ${id}`);continue}
    if((snap.data().squad ?? 'men') === 'women'){note(`SKIP (women): ${id}`);continue}
    const prev=snap.data().position ?? pos
    const data={ position:pos, previousPosition:prev, played:P, won:W, drawn:D, lost:L, goalsFor:GF, goalsAgainst:GA, goalDifference:GF-GA, points:PTS, form:form.split(''), updatedAt:FieldValue.serverTimestamp() }
    note(`${pos}. ${snap.data().team}: P${P} ${W}-${D}-${L} ${GF}:${GA} GD${GF-GA} ${PTS}pts ${form}`)
    if(WRITE) batch.set(ref,data,{merge:true}); n++
  }
  if(WRITE){await batch.commit(); note(`Saved ${n} men's rows (positions 1-16).`)} else note('DRY RUN (WRITE=1 to save)')
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
