import { initializeApp } from 'firebase/app'
import { initializeAuth, browserSessionPersistence } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

/* Public web-app settings (not secrets). Set them in .env, see .env.example */
const env = import.meta.env
const cfg = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
}

export const firebaseReady = Boolean(cfg.apiKey && cfg.projectId && cfg.appId)
export let auth = null
export let db = null

if (firebaseReady) {
  const app = initializeApp(cfg)
  // Session persistence: the sign-in ends when the tab or browser is closed (a refresh keeps it).
  auth = initializeAuth(app, { persistence: browserSessionPersistence })
  db = getFirestore(app)
}