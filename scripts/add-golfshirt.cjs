// Adds the Ekhaya FC Golf Shirt (fanwear, MK 120,000) to the club shop, with its
// product photo. Idempotent (fixed id). WRITE=1 to save.
const os = require('node:os'), path = require('node:path'), fs = require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app')
const { getFirestore, FieldValue } = require('firebase-admin/firestore')
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS || path.join(os.homedir(), 'ekhaya-keys', 'firebase-sa.json'), 'utf8'))) })
const db = getFirestore()
const note = (t) => console.log(process.env.GITHUB_ACTIONS ? `::notice::${t}` : t)
const WRITE = process.env.WRITE === '1'
const ID = 'golfshirt-2026'
const image = fs.readFileSync(path.resolve('scripts/golfshirt-image.b64'), 'utf8').trim()

;(async () => {
  const existing = (await db.collection('shopProducts').get()).docs
  const maxOrder = Math.max(0, ...existing.map((d) => Number(d.data().order) || 0))
  const already = existing.find((d) => d.id === ID)
  const doc = {
    name: 'Ekhaya FC Golf Shirt',
    category: 'fanwear',
    price: 120000,
    description: 'Premium Ekhaya FC golf shirt (polo) with the embroidered club crest and DODA mark. Breathable sport-pique fabric with a classic collar — smart, lightweight and matchday-ready. Available in cream, white and black.',
    images: [image],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    badge: 'New',
    colour: 'third',
    active: true,
    soldOut: false,
    order: already ? (already.data().order ?? maxOrder) : maxOrder + 1,
    updatedAt: FieldValue.serverTimestamp(),
  }
  if (!already) doc.createdAt = FieldValue.serverTimestamp()
  note(`${already ? 'Updating' : 'Adding'} "${doc.name}" — MK ${doc.price.toLocaleString()}, sizes ${doc.sizes.join(' ')}, photo ${(image.length / 1024).toFixed(0)}KB`)
  if (!WRITE) { note('DRY RUN (set WRITE=1 to save).'); return }
  await db.collection('shopProducts').doc(ID).set(doc, { merge: true })
  note('Saved. The golf shirt is live in the shop (Fanwear).')
})().catch((e) => { console.log('::error::' + e.message); process.exit(1) })
