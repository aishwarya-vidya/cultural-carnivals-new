/* Sends an event registration or stallholder application to the free Google Apps Script,
   which emails the "thank you" from the Culture Carnivals Gmail and saves it in a Google Sheet.
   status: "ok" | "invalid" | "limited" (show message) | "unavailable" (old mailto fallback) */
const SCRIPT_URL = import.meta.env.VITE_EMAIL_SCRIPT_URL || 'https://script.google.com/macros/s/AKfycbz5P38Q8lvRwkpnE7l2X1eOZoGxK0bjsTgarcsHOYHNM0CDG-u9nTWFmzejVm3IxeHUlw/exec'

export async function sendConfirmation(kind, fields, event) {
  if (!SCRIPT_URL) return { status: 'unavailable' }
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 20000)
  try {
    // No custom headers on purpose: a plain text/plain POST needs no CORS preflight (Apps Script does not answer one).
    const res = await fetch(SCRIPT_URL, { method: 'POST', body: JSON.stringify({ kind, fields, event: event || null }), signal: ctl.signal })
    const r = await res.json()
    if (r.ok) return { status: 'ok', emailSent: r.emailSent !== false }
    if (r.code === 'invalid') return { status: 'invalid', message: r.message }
    if (r.code === 'limited' || r.code === 'busy') return { status: 'limited', message: r.message }
    return { status: 'unavailable' }
  } catch {
    return { status: 'unavailable' }
  } finally {
    clearTimeout(timer)
  }
}