'use strict'
const { onCall, HttpsError } = require('firebase-functions/v2/https')
const { setGlobalOptions } = require('firebase-functions/v2')
const { defineString } = require('firebase-functions/params')
const logger = require('firebase-functions/logger')
const { initializeApp } = require('firebase-admin/app')
const { getAuth } = require('firebase-admin/auth')
const core = require('./adminCore')

initializeApp()
/* Keep in sync with VITE_FUNCTIONS_REGION on the website. */
setGlobalOptions({ region: 'europe-west2', maxInstances: 10 })

const ADMIN_EMAILS = defineString('ADMIN_EMAILS')

/* Verifies the ID token (including revocation) and that this is an allowlisted admin. */
async function requireAdmin(request) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Please sign in.', { reason: 'unauthenticated' })
  let token
  try { token = await getAuth().verifyIdToken(request.auth.rawToken, true) }
  catch { throw new HttpsError('unauthenticated', 'Your session has expired. Please sign in again.', { reason: 'unauthenticated' }) }

  const email = String(token.email || '').toLowerCase()
  const allowlist = core.parseAllowlist(ADMIN_EMAILS.value())
  if (token.admin !== true || !core.isAllowlisted(email, allowlist)) {
    logger.warn('admin_denied', { uid: token.uid })
    throw new HttpsError('permission-denied', 'This account is not authorised.', { reason: 'not_admin' })
  }
  return { uid: token.uid, token }
}

/* The dashboard opens only for an allowlisted admin with a fresh password sign-in. */
exports.adminSessionStatus = onCall(async (request) => {
  const { token } = await requireAdmin(request)
  const nowSec = Math.floor(Date.now() / 1000)
  if (!core.isFreshSession(token.auth_time, nowSec)) {
    throw new HttpsError('unauthenticated', 'Your admin session has expired. Please sign in again.', { reason: 'session_expired' })
  }
  return { state: 'granted', sessionExpiresAt: core.sessionExpiresAt(token.auth_time) }
})

exports.adminLogout = onCall(async (request) => {
  const { uid } = await requireAdmin(request)
  await getAuth().revokeRefreshTokens(uid)
  logger.info('admin_logout', { uid })
  return { ok: true }
})
