// Records Week 24 league results (non-Ekhaya) and refreshes the last-5 form dots. WRITE=1 to save.
const os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const {initializeApp,cert}=require('firebase-admin/app');const {getFirestore,FieldValue}=require('firebase-admin/firestore')
const kf=process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json')
initializeApp({credential:cert(JSON.parse(fs.readFileSync(kf,'utf8')))});const db=getFirestore()
const note=(t)=>console.log(process.env.GITHUB_ACTIONS?`::notice::${t}`:t)
const WRITE=process.env.WRITE==='1'
const slug=(s)=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
// [homeId, awayId, hs, as, date]
const RESULTS=[
 ['civo-united','red-lions',1,0,'2026-12-19'],
 ['mafco','mighty-wanderers',2,1,'2026-12-19'],
 ['kamuzu-barracks','masters-fc',0,1,'2026-12-19'],
 ['creck-sporting','chitipa-united',1,1,'2026-12-20'],
 ['dedza-dynamos','karonga-united',3,0,'2026-12-20'],
 ['moyale-barracks','blue-eagles',2,3,'2026-12-20'],
 ['silver-strikers','big-bullets',0,0,'2026-12-20'],
]
// new last-5 form (oldest-first), skipping ekhaya & mitundu (match centre already set them)
const FORM={
 'big-bullets':'WDWWD','silver-strikers':'WDWWD','mighty-wanderers':'LDLWL','blue-eagles':'LLWDW',
 'chitipa-united':'WDDLD','masters-fc':'LLDLW','civo-united':'DDLWW','red-lions':'WWDLL',
 'moyale-barracks':'LDDLL','mafco':'WDLDW','creck-sporting':'LWDWD','dedza-dynamos':'LLWDW',
 'kamuzu-barracks':'DWLLL','karonga-united':'DLLDL',
}
;(async()=>{
  const names={}; (await db.collection('standings').get()).forEach(d=>names[d.id]=d.data().team)
  const batch=db.batch(); let r=0,f=0
  for(const [h,a,hs,as,date] of RESULTS){
    const home=names[h],away=names[a]
    if(!home||!away){note(`SKIP result: missing name ${h}/${a}`);continue}
    const id=slug(`${date}-${home}-${away}`)
    note(`result ${date}: ${home} ${hs}-${as} ${away}  [${id}]`)
    if(WRITE) batch.set(db.doc(`leagueResults/${id}`),{id,week:0,date,home,away,homeScore:hs,awayScore:as,createdAt:FieldValue.serverTimestamp()},{merge:true})
    r++
  }
  for(const [id,form] of Object.entries(FORM)){
    const ref=db.doc(`standings/${id}`); const snap=await ref.get()
    if(!snap.exists){note(`SKIP form: no doc ${id}`);continue}
    note(`form ${id}: ${form.split('').join(',')} (newest=${form.slice(-1)})`)
    if(WRITE) batch.set(ref,{form:form.split(''),updatedAt:FieldValue.serverTimestamp()},{merge:true})
    f++
  }
  if(WRITE){await batch.commit(); note(`Saved ${r} results and ${f} form rows.`)} else note('DRY RUN (WRITE=1 to save)')
  process.exit(0)
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
