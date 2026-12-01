import { signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { collection, getDocs, limit, query, where } from 'firebase/firestore'
import LOGO_SRC from './assets/carnivals-logo1.png'
import { auth, db, firebaseReady } from './firebase.js'
import './admin-auth.css'

/* Sign-in uses Firebase Auth; admin access is allowed only if the email is listed in Firestore "admin1". */
const IDLE_MS = 30 * 60 * 1000
const SESSION_MS = 8 * 60 * 60 * 1000

const S = { phase: firebaseReady ? 'checking' : 'unconfigured', msg: null, busy: false, expiresAt: 0 }
let rerender = () => {}, checking = null, bound = false, lastActivity = 0, tGuard = 0, activityOn = false

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const ok = (x) => ({ t: 'ok', x }), bad = (x) => ({ t: 'err', x })

function msgHtml() {
  return S.msg ? `<div class="msg show ${S.msg.t}" role="${S.msg.t === 'err' ? 'alert' : 'status'}">${esc(S.msg.x)}</div>` : '<div class="msg" role="status"></div>'
}

function head(title, sub) {
  return `<div class="adm-head"><div class="lg"><img src="${LOGO_SRC}" alt="Culture Carnivals logo"></div><h1>${title}</h1><p class="adm-sub">${sub}</p></div>`
}

function inner() {
  const dis = S.busy ? ' disabled' : ''
  if (S.phase === 'unconfigured') return head('Admin Portal', 'Admin sign-in is not configured on this site yet.')
  if (S.phase === 'checking') return '<div class="adm-wait" role="status">Checking access…</div>'
  return head('Admin Portal', 'Sign in with your administrator account.') +
    `<form data-adm="login" novalidate><div><label for="adm-email">Email address</label>
<input id="adm-email" name="email" type="email" autocomplete="username" required></div>
<div><label for="adm-pw">Password</label><div class="adm-pw"><input id="adm-pw" name="password" type="password" autocomplete="current-password" required>
<button class="adm-eye" type="button" data-adm-act="togglepw" aria-label="Show password">Show</button></div></div>
${msgHtml()}<button class="btn m" type="submit"${dis}>${S.busy ? 'Signing in…' : 'Sign in'}</button></form>
<p class="adm-note">Only authorised administrator accounts can access this portal.</p>`
}

export const html = () => `<section class="pg"><div class="w adm"><div id="adm-root">${inner()}</div></div></section>`

function paint() {
  const root = document.getElementById('adm-root')
  if (!root) return
  root.innerHTML = inner()
  const first = root.querySelector('input')
  if (first && !S.busy) first.focus()
}

const authMessage = (error) => {
  const code = error && error.code
  if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'].includes(code)) return 'Incorrect email or password.'
  if (code === 'auth/too-many-requests') return 'Too many attempts. Please wait a few minutes and try again.'
  if (code === 'auth/network-request-failed') return 'Network error. Check your connection and try again.'
  if (code === 'permission-denied') return 'Could not read the admin list. Check your Firestore rules.'
  return 'Sign-in failed. Please try again.'
}

const quietSignOut = async () => { try { await signOut(auth) } catch { /* ignore */ } }

async function isAdmin(user) {
  if (!user || !user.email) return false
  const snap = await getDocs(query(collection(db, 'admin1'), where('email', '==', user.email.toLowerCase()), limit(1)))
  return !snap.empty
}

function grant() {
  S.phase = 'granted'; S.msg = null; S.expiresAt = Date.now() + SESSION_MS
  lastActivity = Date.now()
  if (!activityOn) {
    activityOn = true
    ;['click', 'keydown', 'touchstart', 'pointermove'].forEach((event) => addEventListener(event, () => { lastActivity = Date.now() }, { passive: true }))
  }
  clearInterval(tGuard)
  tGuard = setInterval(() => {
    const now = Date.now()
    if (now - lastActivity > IDLE_MS) return expire('You were signed out after 30 minutes of inactivity.')
    if (now >= S.expiresAt) return expire('Your admin session has expired. Please sign in again.')
  }, 15000)
}

async function expire(text) {
  clearInterval(tGuard)
  await quietSignOut()
  S.phase = 'login'; S.msg = bad(text)
  if (location.hash === '#admin') rerender()
}

async function resolveSession() {
  await auth.authStateReady()
  if (!auth.currentUser) { S.phase = 'login'; return }
  try {
    if (!(await isAdmin(auth.currentUser))) throw new Error('not_admin')
    grant()
  } catch {
    await quietSignOut()
    S.phase = 'login'
    S.msg = null
  }
}

async function onSubmit(event) {
  const form = event.target
  if (!form || !form.matches || !form.matches('form[data-adm="login"]')) return
  event.preventDefault(); event.stopPropagation()
  if (S.busy) return

  const email = form.elements.email.value.trim()
  const password = form.elements.password.value
  if (!email || !password) { S.msg = bad('Enter your email address and password.'); return paint() }

  S.busy = true; S.msg = null; paint()
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password)
    if (!(await isAdmin(cred.user))) {
      const err = new Error('not_admin')
      err.notAdmin = true
      throw err
    }
    S.busy = false
    grant()
    return rerender()
  } catch (error) {
    if (auth.currentUser) await quietSignOut()
    S.phase = 'login'
    S.msg = error && error.notAdmin
      ? bad('This account is not authorised for the admin portal.')
      : bad(authMessage(error))
  }
  S.busy = false
  paint()
}

function onClick(event) {
  const button = event.target.closest && event.target.closest('[data-adm-act="togglepw"]')
  if (!button) return
  const input = document.getElementById('adm-pw')
  const show = input.type === 'password'
  input.type = show ? 'text' : 'password'
  button.textContent = show ? 'Hide' : 'Show'
  button.setAttribute('aria-label', show ? 'Hide password' : 'Show password')
}

function bind() {
  if (bound) return
  const app = document.getElementById('app')
  app.addEventListener('submit', onSubmit)
  app.addEventListener('click', onClick)
  bound = true
}

export const adminAccess = {
  html,
  state: () => (S.phase === 'granted' && Date.now() < S.expiresAt ? 'granted' : S.phase === 'granted' ? 'login' : S.phase),
  ensure(rr) {
    rerender = rr; bind()
    if (S.phase === 'checking' && !checking) {
      checking = resolveSession().finally(() => { checking = null; if (S.phase === 'granted') rerender(); else paint() })
    }
  },
  async logout() {
    clearInterval(tGuard)
    await quietSignOut()
    S.phase = 'login'; S.msg = ok('You have been signed out.')
  },
}