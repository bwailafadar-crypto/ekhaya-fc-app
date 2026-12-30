// Posts the "Next up" matchday graphic (FCB Nyasa Big Bullets v Ekhaya FC, Sun 3 Jan)
// as a full-image story on the app. Lives until just after full time. WRITE=1 to post.
const os = require('node:os'), path = require('node:path'), fs = require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app')
const { getFirestore, Timestamp, FieldValue } = require('firebase-admin/firestore')
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS || path.join(os.homedir(), 'ekhaya-keys', 'firebase-sa.json'), 'utf8'))) })
const db = getFirestore()
const note = (t) => console.log(process.env.GITHUB_ACTIONS ? `::notice::${t}` : t)
const WRITE = process.env.WRITE === '1'
const image = fs.readFileSync(path.resolve('scripts/story-image.b64'), 'utf8').trim()
const thumb = fs.readFileSync(path.resolve('scripts/story-thumb.b64'), 'utf8').trim()
const EXPIRES = Date.parse('2027-01-03T17:30:00+02:00') // keep it up until after the match

;(async () => {
  const caption = 'Next up — Big Bullets v Ekhaya FC · Sun 3 Jan, 2:30 PM · Mpira Stadium. Be there for the boys! 🐂💛'
  note(`Story: "${caption}" | image ${(image.length/1024).toFixed(0)}KB, thumb ${(thumb.length/1024).toFixed(0)}KB | expires ${new Date(EXPIRES).toISOString()}`)
  if (!WRITE) { note('DRY RUN (WRITE=1 to post).'); return }
  const ref = db.collection('stories').doc()
  const batch = db.batch()
  // Full-resolution image is loaded on demand from storyImages/{id} by the app.
  batch.set(db.collection('storyImages').doc(ref.id), { image, createdAt: FieldValue.serverTimestamp() })
  batch.set(ref, {
    caption, label: 'Match day', thumb, hasImage: true,
    createdAt: FieldValue.serverTimestamp(),
    expiresAt: Timestamp.fromMillis(EXPIRES), by: 'admin',
  })
  await batch.commit()
  note(`Posted story ${ref.id}. The matchday graphic is live.`)
})().catch((e) => { console.log('::error::' + e.message); process.exit(1) })
