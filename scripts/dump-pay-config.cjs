const os=require('node:os');const path=require('node:path');const fs=require('node:fs')
const {initializeApp,cert}=require('firebase-admin/app');const {getFirestore}=require('firebase-admin/firestore')
const kf=process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json')
initializeApp({credential:cert(JSON.parse(fs.readFileSync(kf,'utf8')))});const db=getFirestore()
;(async()=>{
  const s=(await db.collection('shopSettings').doc('main').get()).data()||{}
  console.log('::notice::shopSettings.payMode='+s.payMode+' payApi='+(s.payApi?'set':'MISSING')+' payName='+s.payName+' airtelNumber='+s.airtelNumber+' mpambaNumber='+s.mpambaNumber)
  const f=(await db.collection('appConfig').doc('flags').get()).data()||{}
  console.log('::notice::flags.shopPinPay='+JSON.stringify((f.flags||{}).shopPinPay)+' allFlags='+JSON.stringify(f.flags||{}))
  // recent orders: status + method + whether they went through PayChangu
  const snap=await db.collection('shopOrders').orderBy('createdAt','desc').limit(8).get()
  snap.forEach(d=>{const o=d.data();console.log('::notice::order '+o.ref+' status='+o.status+' total='+o.total+' payMethod='+((o.payment||{}).method)+' provider='+((o.payment||{}).provider||'manual')+' payStatus='+((o.payment||{}).status||'-'))})
  process.exit(0)
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
