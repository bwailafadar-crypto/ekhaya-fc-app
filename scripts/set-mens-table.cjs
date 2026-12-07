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
 'big-bullets':[1,22,14,7,1,33,11,49,'WWWDW'],
 'silver-strikers':[2,22,12,7,3,31,15,43,'DWWDW'],
 'mighty-wanderers':[3,22,11,7,4,34,16,40,'DWLDL'],
 'blue-eagles':[4,22,12,2,8,32,25,38,'LDLLW'],
 'ekhaya-fc':[5,22,8,8,6,23,18,32,'WLDWW'],
 'mitundu-baptist':[6,22,7,10,5,21,19,31,'WDWDD'],
 'chitipa-united':[7,21,8,5,8,14,20,29,'LDLWD'],
 'red-lions':[8,21,7,7,7,18,18,28,'DLLWW'],
 'masters-fc':[9,22,7,6,9,24,24,27,'DLLLD'],
 'moyale-barracks':[10,22,6,9,7,22,25,27,'DWLDD'],
 'civo-united':[11,22,6,6,10,12,19,24,'LDDDL'],
 'dedza-dynamos':[12,22,5,8,9,15,27,23,'DLLLW'],
 'kamuzu-barracks':[13,22,5,6,11,20,27,21,'DWDWL'],
 'creck-sporting':[14,22,5,6,11,15,23,21,'WDLWD'],
 'mafco':[15,22,5,5,12,16,28,20,'LWWDL'],
 'karonga-united':[16,22,4,7,11,19,34,19,'DLDLL'],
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
