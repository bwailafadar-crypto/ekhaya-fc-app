// Removes every story (status) from the app. node scripts/clear-stories.cjs (WRITE=1 to delete)
const os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app'); const { getFirestore } = require('firebase-admin/firestore')
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json'),'utf8'))) })
const db=getFirestore(); const note=(t)=>console.log(process.env.GITHUB_ACTIONS?`::notice::${t}`:t)
const WRITE=process.env.WRITE==='1'
;(async()=>{
  const snap=await db.collection('stories').get()
  note(`Found ${snap.size} stor${snap.size===1?'y':'ies'}.`)
  for(const d of snap.docs) note(` - ${d.data().label||'(no label)'}: ${d.data().caption||''}`)
  if(!WRITE){ note('DRY RUN (WRITE=1 to delete).'); return }
  let n=0
  while(true){
    const batchSnap=await db.collection('stories').limit(400).get()
    if(batchSnap.empty) break
    const batch=db.batch(); batchSnap.docs.forEach(d=>batch.delete(d.ref)); await batch.commit()
    n+=batchSnap.size
    if(batchSnap.size<400) break
  }
  note(`Deleted ${n} stor${n===1?'y':'ies'}. The status bar is now empty.`)
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
