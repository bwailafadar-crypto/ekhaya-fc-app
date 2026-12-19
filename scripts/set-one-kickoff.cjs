// Sets ONE fixture's kick-off to a given Malawi time. FIXTURE=<id> TIME=HH:MM APPLY=1
const os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const {initializeApp,cert}=require('firebase-admin/app');const {getFirestore,FieldValue}=require('firebase-admin/firestore')
const kf=process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json')
initializeApp({credential:cert(JSON.parse(fs.readFileSync(kf,'utf8')))});const db=getFirestore()
const note=(t)=>console.log(process.env.GITHUB_ACTIONS?`::notice::${t}`:t)
const APPLY=process.env.APPLY==='1'
const FIXTURE=process.env.FIXTURE
const TIME=process.env.TIME||'14:30'
function malawiTime(date){const v=String(date);if(!/[zZ]|[+-]\d\d:?\d\d$/.test(v))return v.slice(11,16);const ms=new Date(v).getTime();return Number.isNaN(ms)?'':new Date(ms+2*3600000).toISOString().slice(11,16)}
function withTime(date,time){const v=String(date);if(!/[zZ]|[+-]\d\d:?\d\d$/.test(v))return `${v.slice(0,11)}${time}${v.slice(16)}`;const day=new Date(new Date(v).getTime()+2*3600000).toISOString().slice(0,10);return `${day}T${time}:00+02:00`}
;(async()=>{
  if(!FIXTURE){console.log('::error::FIXTURE required');process.exit(1)}
  const ref=db.doc(`fixtures/${FIXTURE}`);const snap=await ref.get()
  if(!snap.exists){console.log(`::error::fixture ${FIXTURE} not found`);process.exit(1)}
  const f=snap.data();const cur=malawiTime(f.date);const next=withTime(f.date,TIME)
  note(`${f.home} v ${f.away}: kick-off ${cur||'none'} -> ${TIME} (date ${next})`)
  if(!APPLY){note('PREVIEW — set APPLY=1 to save.');return}
  await ref.update({date:next,updatedAt:FieldValue.serverTimestamp()})
  try{await require('./publish-snapshot.cjs').publishSnapshot();note('Snapshot published — fans see the new time now.')}catch(e){note('saved; snapshot skipped: '+e.message)}
  note('Saved.')
  process.exit(0)
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
