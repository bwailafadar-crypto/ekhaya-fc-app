// Read-only: compares the YouTube feed with stored + hidden videos to find any
// feed video that is being skipped (hidden) or missing.
const os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app'); const { getFirestore } = require('firebase-admin/firestore')
initializeApp({credential:cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS||path.join(os.homedir(),'ekhaya-keys','firebase-sa.json'),'utf8')))})
const db=getFirestore(); const note=t=>console.log(process.env.GITHUB_ACTIONS?`::notice::${t}`:t)
const UA={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36','accept-language':'en-US,en;q=0.9','cookie':'CONSENT=YES+1'}
;(async()=>{
  const cfg=(await db.doc('tvConfig/youtube').get()).data()||{}
  const hidden=new Set(Array.isArray(cfg.hidden)?cfg.hidden:[])
  note(`channelId=${cfg.channelId} hiddenCount=${hidden.size} inFeed=${cfg.inFeed} lastAdded=${cfg.lastAdded} error=${cfg.error||'none'}`)
  const have=new Set((await db.collection('videos').get()).docs.map(d=>d.id))
  const xml=await (await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${cfg.channelId}`,{headers:UA})).text()
  const entries=[...xml.matchAll(/<entry>[\s\S]*?<yt:videoId>([\w-]+)<\/yt:videoId>[\s\S]*?<title>([^<]*)<\/title>[\s\S]*?<published>([^<]*)<\/published>[\s\S]*?<\/entry>/g)]
  note(`FEED entries=${entries.length}`)
  for(const [,id,title,pub] of entries.slice(0,6)){
    const flag=have.has(id)?'STORED':hidden.has(id)?'HIDDEN(skipped)':'NEW(would add)'
    note(`${pub.slice(0,10)} [${flag}] ${title.slice(0,55)} (${id})`)
  }
  if(hidden.size) note(`hidden ids: ${[...hidden].join(', ')}`)
})().catch(e=>{console.log('::error::'+e.message);process.exit(1)})
