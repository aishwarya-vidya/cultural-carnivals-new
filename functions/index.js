'use strict'
const { onCall, HttpsError } = require('firebase-functions/v2/https')
const { setGlobalOptions } = require('firebase-functions/v2')
const { defineString } = require('firebase-functions/params')
const logger = require('firebase-functions/logger')
const { initializeApp } = require('firebase-admin/app')
const { getAuth } = require('firebase-admin/auth')
const core = require('./adminCore')
const { defineSecret } = require('firebase-functions/params')   // added: secret for the email provider
const { getFirestore } = require('firebase-admin/firestore')    // added: stores form submissions
const forms = require('./formCore')                              // added: validation + email templates

initializeApp()
/* Keep in sync with VITE_FUNCTIONS_REGION on the website. */
setGlobalOptions({ region: 'europe-west2', maxInstances: 10 })

const ADMIN_EMAILS = defineString('ADMIN_EMAILS')
// added: settings for the thank-you emails
const RESEND_API_KEY = defineSecret('RESEND_API_KEY')
const OTP_FROM_EMAIL = defineString('OTP_FROM_EMAIL')   // e.g. Culture Carnivals <no-reply@yourdomain.com>
const ORGANISER_EMAIL = defineString('ORGANISER_EMAIL', { default: 'culturecarnivals26@gmail.com' }) // gets a copy of every registration
const db = getFirestore()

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

/* ===================== added: automatic "thank you" emails ===================== */

async function sendEmail({ to, subject, html, text, replyTo }) {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 10000)
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY.value()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: OTP_FROM_EMAIL.value(), to: [to], subject, html, text, ...(replyTo ? { reply_to: replyTo } : {}) }),
      signal: ctl.signal,
    })
    if (!r.ok) throw new Error(`Email provider responded ${r.status}`)
  } finally { clearTimeout(timer) }
}

/* Public form: event registration / stallholder application.
   Saves it, emails a "thank you" to the person and a copy to the organiser. */
exports.submitForm = onCall({ secrets: [RESEND_API_KEY] }, async (request) => {
  const v = forms.validate(request.data)
  if (!v.ok) throw new HttpsError('invalid-argument', v.message, { reason: 'invalid' })

  /* rate limits per email address and per network address (hashed, using the email key as the secret) */
  const now = Date.now()
  const ip = (request.rawRequest && request.rawRequest.ip) || 'unknown'
  const pepper = RESEND_API_KEY.value()
  const keys = [
    [forms.rateKey(pepper, 'email', v.fields['Email Address']), forms.LIMITS.PER_EMAIL],
    [forms.rateKey(pepper, 'ip', ip), forms.LIMITS.PER_IP],
  ]
  const allowed = await db.runTransaction(async (tx) => {
    const refs = keys.map(([k]) => db.collection('formRateLimits').doc(k))
    const snaps = await Promise.all(refs.map((r) => tx.get(r)))
    const next = snaps.map((s, i) => forms.bump(s.exists ? s.data() : null, now, keys[i][1]))
    if (next.some((n) => !n)) return false
    next.forEach((n, i) => tx.set(refs[i], n))
    return true
  })
  if (!allowed) throw new HttpsError('resource-exhausted', 'Too many submissions. Please try again later.', { reason: 'limited' })

  const doc = db.collection('formSubmissions').doc()
  await doc.set({ kind: v.kind, fields: v.fields, event: v.event, createdAt: now, emailSent: false })

  let emailSent = false
  try {
    const m = forms.userEmail(v)
    await sendEmail({ to: v.fields['Email Address'], subject: m.subject, html: m.html, text: m.text, replyTo: forms.BRAND.email })
    emailSent = true
    await doc.update({ emailSent: true })
  } catch (e) { logger.error('form_confirmation_failed', { id: doc.id, message: e.message }) }
  try {
    const m = forms.organiserEmail(v)
    await sendEmail({ to: ORGANISER_EMAIL.value(), subject: m.subject, html: m.html, text: m.text, replyTo: v.fields['Email Address'] })
  } catch (e) { logger.error('form_organiser_email_failed', { id: doc.id, message: e.message }) }

  logger.info('form_submitted', { id: doc.id, kind: v.kind, emailSent })
  return { ok: true, emailSent }
})