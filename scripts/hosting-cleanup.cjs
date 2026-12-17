// Frees Firebase Hosting storage by deleting old finalized versions, keeping the
// most recent KEEP. Runs in GitHub Actions with the service account.
const { GoogleAuth } = require('google-auth-library')
const SITE = process.env.SITE || 'ekhaya-fc-app'
const KEEP = Number(process.env.KEEP || 8)

;(async () => {
  const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] })
  const client = await auth.getClient()
  const base = `https://firebasehosting.googleapis.com/v1beta1/sites/${SITE}`
  let versions = [], token = ''
  do {
    const r = await client.request({ url: `${base}/versions?pageSize=100${token ? `&pageToken=${token}` : ''}` })
    versions = versions.concat(r.data.versions || [])
    token = r.data.nextPageToken || ''
  } while (token)
  const finalized = versions.filter((v) => v.status === 'FINALIZED').sort((a, b) => String(b.createTime || '').localeCompare(String(a.createTime || '')))
  const toDelete = finalized.slice(KEEP)
  console.log(`::notice::Versions total=${versions.length} finalized=${finalized.length} keep=${KEEP} delete=${toDelete.length}`)
  let ok = 0, fail = 0
  for (const v of toDelete) {
    try { await client.request({ url: `https://firebasehosting.googleapis.com/v1beta1/${v.name}`, method: 'DELETE' }); ok++ }
    catch (e) { fail++; if (fail <= 3) console.log('::warning::delete failed: ' + String(e.message || '').slice(0, 140)) }
  }
  console.log(`::notice::Deleted ${ok} old version(s), ${fail} failed. Storage freed.`)
  if (ok === 0 && toDelete.length > 0) { console.log('::error::Could not delete any versions — the service account may lack Firebase Hosting admin permission.'); process.exit(1) }
})().catch((e) => { console.log('::error::cleanup failed: ' + e.message); process.exit(1) })
