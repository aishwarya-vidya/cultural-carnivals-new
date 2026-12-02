import { initializeApp, getApps, getApp } from 'firebase/app'
import { getFunctions, httpsCallable } from 'firebase/functions'

const env = import.meta.env

export async function sendConfirmation(kind, fields, event) {
  alert('DEBUG 1: confirmation code is running')
  try {
    const cfg = {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    }
    if (!cfg.apiKey || !cfg.projectId) {
      alert('DEBUG ERROR: Firebase settings are missing on this build (VITE_FIREBASE_* not set on Render)')
      return { status: 'unavailable' }
    }
    const app = getApps().length ? getApp() : initializeApp(cfg)
    const fn = httpsCallable(getFunctions(app, env.VITE_FUNCTIONS_REGION || 'europe-west2'), 'submitForm')
    const r = (await fn({ kind, fields, event: event || null })).data
    alert('DEBUG 2: function worked. emailSent = ' + r.emailSent)
    return { status: 'ok', emailSent: r.emailSent !== false }
  } catch (e) {
    alert('DEBUG ERROR: ' + (e && e.code) + ' | ' + (e && e.message))
    const c = e && e.code
    if (c === 'functions/invalid-argument') return { status: 'invalid', message: e.message }
    if (c === 'functions/resource-exhausted') return { status: 'limited', message: e.message }
    return { status: 'unavailable' }
  }
}