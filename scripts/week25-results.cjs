// Applies Week 25 men's results (Sat 02-01-2027) to the live standings:
// records each result, adds played/W-D-L/goals/points, appends the form dot,
// recomputes goal difference and positions, then republishes the snapshot.
// Reads the live table first (no hard-coded totals). node scripts/week25-results.cjs (WRITE=1 to save)
const os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app'); const { getFirestore, FieldValue } = require('firebase-admin/firestore')
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json'),'utf8'))) })
const db=getFirestore(); const note=(t)=>console.log(process.env.GITHUB_ACTIONS?`::notice::${t}`:t)
const WRITE=process.env.WRITE==='1'
const slug=(s)=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')

// [homeId, awayId, homeScore, awayScore, date]
const RESULTS=[
 ['karonga-united','silver-strikers',0,0,'2027-01-02'],
 ['mighty-wanderers','civo-united',3,0,'2027-01-02'],
 ['blue-eagles','kamuzu-barracks',2,1,'2027-01-02'],
]

const g=(d,...keys)=>{ for(const k of keys){ if(d[k]!=null) return d[k] } return 0 }
function applyResult(d, gf, ga){
  d.played=g(d,'played','matchesPlayed')+1
  d.goalsFor=g(d,'goalsFor')+gf
  d.goalsAgainst=g(d,'goalsAgainst')+ga
  let letter
  if(gf>ga){ d.won=g(d,'won','wins')+1; d.points=g(d,'points')+3; letter='W' }
  else if(gf===ga){ d.drawn=g(d,'drawn','draw','draws')+1; d.points=g(d,'points')+1; letter='D' }
  else { d.lost=g(d,'lost','losses')+1; letter='L' }
  d.goalDifference=d.goalsFor-d.goalsAgainst
  const form=Array.isArray(d.form)?d.form.slice():[]
  form.push(letter); d.form=form.slice(-5)
  return letter
}

;(async()=>{
  const docs=(await db.collection('standings').get()).docs
  const men={}; const orig={}
  docs.forEach(s=>{ const d=s.data(); if((d.squad??'men')!=='women'){ men[s.id]={...d}; orig[s.id]={...d} } })
  const names={}; docs.forEach(s=>names[s.id]=s.data().team)

  const results=[]
  for(const [h,a,hs,as,date] of RESULTS){
    if(!men[h]||!men[a]){ note(`SKIP result: missing men row ${h}/${a}`); continue }
    const lh=applyResult(men[h],hs,as), la=applyResult(men[a],as,hs)
    results.push({h,a,hs,as,date})
    note(`${date}: ${names[h]} ${hs}-${as} ${names[a]}  (${names[h]}:${lh}, ${names[a]}:${la})`)
  }

  // recompute positions across all men rows
  const order=Object.keys(men).sort((x,y)=>{
    const A=men[x],B=men[y]
    return (g(B,'points')-g(A,'points')) || (B.goalDifference-A.goalDifference) || (g(B,'goalsFor')-g(A,'goalsFor')) || String(A.team).localeCompare(String(B.team))
  })
  order.forEach((id,i)=>{ men[id].position=i+1; men[id].previousPosition=orig[id].position ?? i+1 })

  const batch=db.batch(); let w=0
  const changedIds=new Set(results.flatMap(r=>[r.h,r.a]))
  for(const id of order){
    const posChanged=men[id].position!==orig[id].position
    if(!changedIds.has(id) && !posChanged) continue
    const d=men[id]
    const data={ position:d.position, previousPosition:d.previousPosition, played:d.played, won:g(d,'won','wins'), drawn:g(d,'drawn','draw','draws'), lost:g(d,'lost','losses'), goalsFor:d.goalsFor, goalsAgainst:d.goalsAgainst, goalDifference:d.goalDifference, points:d.points, form:d.form, updatedAt:FieldValue.serverTimestamp() }
    note(`${data.position}. ${names[id]}: P${data.played} ${data.won}-${data.drawn}-${data.lost} ${data.goalsFor}:${data.goalsAgainst} GD${data.goalDifference} ${data.points}pts form=${data.form.join('')}`)
    if(WRITE) batch.set(db.doc(`standings/${id}`),data,{merge:true}); w++
  }
  for(const {h,a,hs,as,date} of results){
    const home=names[h],away=names[a]; const id=slug(`${date}-${home}-${away}`)
    if(WRITE) batch.set(db.doc(`leagueResults/${id}`),{id,week:25,date,home,away,homeScore:hs,awayScore:as,createdAt:FieldValue.serverTimestamp()},{merge:true})
  }
  if(WRITE){
    await batch.commit(); note(`Saved ${results.length} results + ${w} standings rows.`)
    await require('./publish-snapshot.cjs').publishSnapshot(); note('Snapshot republished.')
  } else note('DRY RUN (WRITE=1 to save)')
  process.exit(0)
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
