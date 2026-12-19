// Adds a commentary event to a fixture. FIXTURE=<id> MINUTE=45 ADDED=1 TEXT="..." PLAYER="Name" APPLY=1
const os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const {initializeApp,cert}=require('firebase-admin/app');const {getFirestore,FieldValue}=require('firebase-admin/firestore')
const kf=process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json')
initializeApp({credential:cert(JSON.parse(fs.readFileSync(kf,'utf8')))});const db=getFirestore()
const note=(t)=>console.log(process.env.GITHUB_ACTIONS?`::notice::${t}`:t)
const norm=(s)=>String(s||'').toLowerCase().normalize('NFD').replace(/[^a-z ]/g,'').trim()
const APPLY=process.env.APPLY==='1',FIXTURE=process.env.FIXTURE,TEXT=process.env.TEXT||''
const MINUTE=Number(process.env.MINUTE||'45'),ADDED=Number(process.env.ADDED||'0'),PLAYER=process.env.PLAYER||''
;(async()=>{
  if(!FIXTURE||!TEXT){console.log('::error::FIXTURE and TEXT required');process.exit(1)}
  const ref=db.doc(`fixtures/${FIXTURE}`);const snap=await ref.get()
  if(!snap.exists){console.log(`::error::fixture ${FIXTURE} not found`);process.exit(1)}
  const f=snap.data();const club=/ekhaya/i.test(f.home)?f.home:f.away
  let player=null
  if(PLAYER){const ps=(await db.collection('players').get()).docs.map(d=>({id:d.id,...d.data()})).filter(p=>p.team==='senior')
    player=ps.find(p=>norm(p.name)===norm(PLAYER))||ps.find(p=>norm(p.name).endsWith(norm(PLAYER).split(' ').slice(-1)[0]))}
  const ev={kind:'commentary',minute:MINUTE,team:club,text:TEXT,createdAt:FieldValue.serverTimestamp(),
    ...(ADDED?{addedTime:ADDED}:{}),...(player?{playerId:player.id,playerName:player.name}:PLAYER?{playerName:PLAYER}:{})}
  note(`${f.home} v ${f.away} — ${MINUTE}${ADDED?'+'+ADDED:''}' commentary: "${TEXT}"${player?` [matched ${player.name}]`:PLAYER?` [player "${PLAYER}" NOT matched]`:''}`)
  if(!APPLY){note('PREVIEW — set APPLY=1 to save.');return}
  await ref.collection('events').add(ev)
  await ref.update({eventCount:FieldValue.increment(1),updatedAt:FieldValue.serverTimestamp()})
  note('Saved — live viewers see it now.')
  process.exit(0)
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
