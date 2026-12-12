// Overwrites the men's league standings with the official table. node scripts/set-mens-table.cjs (WRITE=1)
// Source: FDH Bank Premiership table as of 12-12-2026 (Flashscore), carried forward
// from the live table. This round: Mighty 3-0 Mitundu, Creck 4-1 Kamuzu,
// Blue Eagles 0-0 Karonga, MAFCO 3-0 Dedza. (MAFCO/Dedza W-D-L split reconstructed.)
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
 'big-bullets':[1,22,14,7,1,33,11,49,'WWWDW'],
 'mighty-wanderers':[2,23,12,7,4,37,16,43,'WLDLW'],
 'silver-strikers':[3,22,12,7,3,31,15,43,'DWWDW'],
 'blue-eagles':[4,23,12,3,8,32,25,39,'DLLWD'],
 'ekhaya-fc':[5,22,8,8,6,23,18,32,'WLDWW'],
 'mitundu-baptist':[6,23,7,10,6,21,22,31,'DWDDL'],
 'chitipa-united':[7,22,8,6,8,14,20,30,'DLWDD'],
 'red-lions':[8,22,7,8,7,18,18,29,'LLWWD'],
 'masters-fc':[9,22,7,6,9,23,23,27,'DLLLD'],
 'moyale-barracks':[10,22,6,9,7,22,25,27,'DWLDD'],
 'creck-sporting':[11,23,6,6,11,19,24,24,'DLWDW'],
 'civo-united':[12,22,6,6,10,12,19,24,'LDDDL'],
 'mafco':[13,23,6,6,11,20,29,24,'WWDLW'],
 'kamuzu-barracks':[14,23,5,6,12,21,31,21,'WDWLL'],
 'dedza-dynamos':[15,23,5,6,12,15,30,21,'LLLWL'],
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
