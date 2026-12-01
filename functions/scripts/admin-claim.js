'use strict'
/* Grants or removes the server-side "admin" custom claim.
   Usage:  GCLOUD_PROJECT=your-project-id node scripts/admin-claim.js grant admin@example.com
           GCLOUD_PROJECT=your-project-id node scripts/admin-claim.js revoke admin@example.com
   Authenticate first with `gcloud auth application-default login` or GOOGLE_APPLICATION_CREDENTIALS. */
const { initializeApp } = require('firebase-admin/app')
const { getAuth } = require('firebase-admin/auth')

const [, , action, email] = process.argv
if (!['grant', 'revoke'].includes(action) || !email || !process.env.GCLOUD_PROJECT) {
  console.error('Usage: GCLOUD_PROJECT=<project-id> node scripts/admin-claim.js <grant|revoke> <email>')
  process.exit(1)
}
initializeApp({ projectId: process.env.GCLOUD_PROJECT })
;(async () => {
  const auth = getAuth()
  const user = await auth.getUserByEmail(email) // create the account in Firebase Console first
  if (action === 'grant') {
    await auth.setCustomUserClaims(user.uid, { ...(user.customClaims || {}), admin: true })
    console.log(`Granted admin to ${email}. The email must also be listed in ADMIN_EMAILS.`)
  } else {
    await auth.setCustomUserClaims(user.uid, {})
    await auth.revokeRefreshTokens(user.uid)
    console.log(`Removed admin from ${email} and revoked their sessions.`)
  }
})().catch((e) => { console.error(e.message); process.exit(1) })
