import { getApp } from 'firebase/app'
import { getFunctions, httpsCallable } from 'firebase/functions'

/* Sends an event registration or stallholder application to the submitForm Cloud Function.
   status: "ok" | "invalid" | "limited" (show message) | "unavailable" (old mailto fallback) */
export async function sendConfirmation(kind, fields, event) {
  let fn
  try {
    const region = import.meta.env.VITE_FUNCTIONS_REGION || 'europe-west2'
    fn = httpsCallable(getFunctions(getApp(), region), 'submitForm')
  } catch {
    return { status: 'unavailable' }
  }
  try {
    const r = (await fn({ kind, fields, event: event || null })).data
    return { status: 'ok', emailSent: r.emailSent !== false }
  } catch (e) {
    const c = e && e.code
    if (c === 'functions/invalid-argument') return { status: 'invalid', message: e.message }
    if (c === 'functions/resource-exhausted') return { status: 'limited', message: e.message }
    return { status: 'unavailable' }
  }
}