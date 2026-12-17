const os=require('node:os');const path=require('node:path');const fs=require('node:fs')
const {initializeApp,cert}=require('firebase-admin/app');const {getFirestore}=require('firebase-admin/firestore')
const kf=process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json')
initializeApp({credential:cert(JSON.parse(fs.readFileSync(kf,'utf8')))});const db=getFirestore()
const KEEP=new Set(['paid','ready','collected'])
;(async()=>{
  const snap=await db.collection('shopOrders').get()
  let del=0,kept=0
  const batch=db.batch()
  snap.forEach(d=>{const o=d.data()
    if(KEEP.has(o.status)){kept++;console.log('::notice::KEEP '+o.ref+' status='+o.status+' total='+o.total+' name='+o.name)}
    else{del++;batch.delete(d.ref);console.log('::notice::DELETE '+o.ref+' status='+o.status+' total='+o.total+' name='+o.name)}
  })
  if(del>0) await batch.commit()
  console.log('::notice::DONE deleted='+del+' kept='+kept)
  process.exit(0)
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
