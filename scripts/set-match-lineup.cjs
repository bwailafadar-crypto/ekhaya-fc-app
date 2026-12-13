// Sets the starting XI and subs for a fixture. node scripts/set-match-lineup.cjs (WRITE=1)
const os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app'); const { getFirestore, FieldValue } = require('firebase-admin/firestore')
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json'),'utf8'))) })
const db=getFirestore(); const note=(t)=>console.log(process.env.GITHUB_ACTIONS?`::notice::${t}`:t)
const WRITE=process.env.WRITE==='1'
const FIXTURE=process.env.FIXTURE||'2026-12-13-moyale-barracks-v-ekhaya-fc'

// Starting XI v Moyale Barracks (13-12-2026)
const STARTERS=['Clever Mkungula','Samuel Rukura','Happy Mphepo','Charles Mafaiti','Francis Chimbayo',
  'Andrew Lameck','Vincent Salawira','Blessings Malinda','Chimwemwe Chunga','Levie Mnyenyembe','John Mchema']
// Substitutes (the rest of the 20-man squad)
const SUBS=['Joshua Waka','Hope Mustafa','Joseph McDonald','Isaiah Nyirenda','Moses Banda',
  'Joseph Saiwa','Wongani Kaponya','Alfred Chizinga','Allen Chihana']
const CAPTAIN='Happy Mphepo'

const norm=(s)=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim()
const surname=(s)=>norm(s).split(' ').pop()
;(async()=>{
  const fx=await db.doc(`fixtures/${FIXTURE}`).get()
  if(!fx.exists){console.log(`::error::fixture ${FIXTURE} not found`);process.exit(1)}
  const men=(await db.collection('players').get()).docs.filter(d=>(d.data().squad??'men')==='men')
  const byName=new Map(men.map(d=>[norm(d.data().name),d]))
  const bySur=new Map(); for(const d of men){const k=surname(d.data().name); bySur.set(k,(bySur.get(k)||[]).concat(d))}
  const resolve=(name)=>{
    const e=byName.get(norm(name)); if(e) return e.id
    const s=bySur.get(surname(name))||[]
    if(s.length===1){ note(`alias: "${name}" -> "${s[0].data().name}"`); return s[0].id }
    console.log(`::error::cannot resolve "${name}" (${s.length} surname matches)`); process.exit(1)
  }
  const starting=STARTERS.map(resolve)
  const bench=SUBS.map(resolve)
  const dupes=starting.filter(id=>bench.includes(id))
  if(dupes.length){console.log('::error::player in both XI and bench: '+dupes.join(','));process.exit(1)}
  note(`XI (${starting.length}): ${STARTERS.join(', ')}`)
  note(`Subs (${bench.length}): ${SUBS.join(', ')}`)
  if(starting.length!==11){console.log('::error::XI is not 11');process.exit(1)}
  const captainId=CAPTAIN?resolve(CAPTAIN):null
  if(captainId) note(`Captain: ${CAPTAIN}`)
  if(!WRITE){note('DRY RUN (WRITE=1 to save).');return}
  await db.doc(`fixtures/${FIXTURE}`).set({ startingPlayerIds:starting, benchPlayerIds:bench, ...(captainId?{captainId}:{}), lineupConfirmed:true, updatedAt:FieldValue.serverTimestamp() },{merge:true})
  note('Saved line-up: 11 starters, '+bench.length+' subs.')
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
