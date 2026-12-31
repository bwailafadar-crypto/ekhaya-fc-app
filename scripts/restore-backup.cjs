// Restores Firestore from a daily backup made by scripts/security-check.cjs.
//
// The backup is a folder of JSON files, one per collection. A top-level
// collection is "<name>.json"; a subcollection is "<col>__<docId>__<sub>.json".
// Each file maps docId -> document data.
//
//   node scripts/restore-backup.cjs                 -> DRY RUN (shows what would change, writes nothing)
//   node scripts/restore-backup.cjs --apply         -> actually writes the documents
//   node scripts/restore-backup.cjs --only users    -> just the users.json file
//   node scripts/restore-backup.cjs --dir backup    -> read from a folder (default: backup/)
//   node scripts/restore-backup.cjs --merge         -> merge into existing docs instead of overwriting
//
// SAFETY: dry run unless --apply is given; it only WRITES the documents in the
// backup (it never deletes documents that exist now but are not in the backup).
// Always do a drill into a TEST project first (set GOOGLE_APPLICATION_CREDENTIALS
// to a test-project service account) before ever restoring production.
const os = require('node:os'), path = require('node:path'), fs = require('node:fs')
const { initializeApp, cert } = require('firebase-admin/app')
const { getFirestore, Timestamp } = require('firebase-admin/firestore')

const apply = process.argv.includes('--apply')
const merge = process.argv.includes('--merge')
const only = (process.argv[process.argv.indexOf('--only') + 1] || '').replace(/\.json$/, '')
const dir = path.resolve(process.argv[process.argv.indexOf('--dir') + 1] && !process.argv[process.argv.indexOf('--dir') + 1].startsWith('--') ? process.argv[process.argv.indexOf('--dir') + 1] : 'backup')

const keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS || path.join(os.homedir(), 'ekhaya-keys', 'firebase-sa.json')
if (!fs.existsSync(keyFile)) { console.error('No service-account key. Set GOOGLE_APPLICATION_CREDENTIALS or run `npm run save-firebase-key`.'); process.exit(1) }
const sa = JSON.parse(fs.readFileSync(keyFile, 'utf8'))
initializeApp({ credential: cert(sa) })
const db = getFirestore()

// JSON loses Firestore types; turn timestamp-shaped objects back into Timestamps.
function revive(value) {
  if (Array.isArray(value)) return value.map(revive)
  if (value && typeof value === 'object') {
    const s = value._seconds ?? value.seconds
    const n = value._nanoseconds ?? value.nanoseconds
    const keys = Object.keys(value)
    if (typeof s === 'number' && typeof n === 'number' && keys.length === 2) return new Timestamp(s, n)
    const out = {}
    for (const k of keys) out[k] = revive(value[k])
    return out
  }
  return value
}

// "users.json" -> db.collection('users');  "fixtures__<id>__chat.json" -> that subcollection.
function collectionFor(name) {
  const parts = name.replace(/\.json$/, '').split('__')
  let ref = db.collection(parts[0])
  for (let i = 1; i < parts.length; i += 2) ref = ref.doc(parts[i]).collection(parts[i + 1])
  return ref
}

;(async () => {
  if (!fs.existsSync(dir)) { console.error(`Backup folder not found: ${dir}`); process.exit(1) }
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && (!only || f.replace(/\.json$/, '') === only))
  if (!files.length) { console.error(`No backup files in ${dir}${only ? ` matching "${only}"` : ''}.`); process.exit(1) }

  console.log(`Project:   ${sa.project_id}`)
  console.log(`Backup:    ${dir} (${files.length} file(s))`)
  console.log(`Mode:      ${apply ? (merge ? 'APPLY (merge)' : 'APPLY (overwrite)') : 'DRY RUN'}`)
  if (apply && /ekhaya-fc-app/.test(String(sa.project_id)) && !process.env.I_UNDERSTAND_PRODUCTION) {
    console.error('\nRefusing to write to the PRODUCTION project without confirmation.')
    console.error('Do a drill in a test project first. To restore production on purpose, set I_UNDERSTAND_PRODUCTION=1.')
    process.exit(1)
  }

  let docs = 0, writes = 0
  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'))
    const ids = Object.keys(data)
    docs += ids.length
    const ref = collectionFor(file)
    console.log(`  ${file.replace(/\.json$/, '').replace(/__/g, ' / ')}: ${ids.length} doc(s)`)
    if (!apply) continue
    let batch = db.batch(), inBatch = 0
    for (const id of ids) {
      batch.set(ref.doc(id), revive(data[id]), merge ? { merge: true } : undefined)
      writes++; inBatch++
      if (inBatch >= 400) { await batch.commit(); batch = db.batch(); inBatch = 0 }
    }
    if (inBatch) await batch.commit()
  }

  console.log(`\n${apply ? `Restored ${writes} document(s).` : `Would restore ${docs} document(s). Re-run with --apply to write.`}`)
})().catch((e) => { console.error('::error::' + e.message); process.exit(1) })
