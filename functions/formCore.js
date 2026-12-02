'use strict'
/* Validation, email templates and rate-limit rules for public form submissions (pure, unit tested). */
const crypto = require('node:crypto')

const BRAND = { name: 'Culture Carnivals', email: 'culturecarnivals26@gmail.com', whatsapp: '07587 841280', instagram: '@culturecarnivals' }
const LIMITS = { PER_EMAIL: 3, PER_IP: 10, WINDOW_MS: 60 * 60 * 1000 }

const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/

const SPECS = {
  registration: [['Full Name', 100, 1], ['Email Address', 254, 1], ['Phone Number', 30, 0], ['Number of Guests', 3, 1]],
  stallholder: [['Full Name', 100, 1], ['Business Name', 120, 1], ['Contact Number', 30, 1], ['Email Address', 254, 1], ['Business Category', 60, 0],
    ['Instagram or Website Link', 200, 0], ['Preferred Event', 120, 0], ['Product and Business Description', 1500, 1]],
}

/* Returns { ok:true, kind, fields, event } or { ok:false, message }. Anything not listed is dropped. */
function validate(input) {
  const kind = input && input.kind
  if (!SPECS[kind]) return { ok: false, message: 'Unknown form.' }
  const raw = (input.fields && typeof input.fields === 'object') ? input.fields : {}
  const fields = {}
  for (const [name, max, req] of SPECS[kind]) {
    const v = clean(raw[name], max)
    if (req && !v) return { ok: false, message: `Please fill in "${name}".` }
    if (v) fields[name] = v
  }
  fields['Email Address'] = fields['Email Address'].toLowerCase()
  if (!EMAIL_RE.test(fields['Email Address'])) return { ok: false, message: 'Please enter a valid email address.' }
  if (kind === 'registration') {
    const g = Number(fields['Number of Guests'])
    if (!Number.isInteger(g) || g < 1 || g > 50) return { ok: false, message: 'Number of guests must be between 1 and 50.' }
    fields['Number of Guests'] = String(g)
  }
  const e = (input.event && typeof input.event === 'object') ? input.event : {}
  const event = { name: clean(e.name, 120), date: clean(e.date, 60), time: clean(e.time, 60), venue: clean(e.venue, 120), addr: clean(e.addr, 120) }
  if (kind === 'registration' && !event.name) return { ok: false, message: 'Event details are missing. Please refresh the page and try again.' }
  return { ok: true, kind, fields, event }
}

const firstName = (n) => esc(String(n).split(' ')[0])
const wrap = (title, body) => `<div style="font-family:Poppins,Arial,sans-serif;max-width:520px;margin:auto;padding:28px;border:1px solid #f6dcea;border-radius:18px;color:#241526;line-height:1.55">
<h2 style="margin:0 0 6px;color:#680B46;font-family:Georgia,serif">${esc(title)}</h2>${body}
<hr style="border:0;border-top:1px solid #f6dcea;margin:22px 0 12px">
<p style="color:#6b4a5e;font-size:13px;margin:0">${BRAND.name} &middot; Many Cultures. One Community.<br>Email ${BRAND.email} &middot; WhatsApp ${BRAND.whatsapp} &middot; Instagram ${BRAND.instagram}</p></div>`

/* Confirmation sent to the person who registered / applied. */
function userEmail(v) {
  const f = v.fields, ev = v.event
  if (v.kind === 'registration') {
    const lines = [['Event', ev.name], ['Date', ev.date], ['Time', ev.time], ['Venue', [ev.venue, ev.addr].filter(Boolean).join(', ')], ['Guests', f['Number of Guests']]].filter((x) => x[1])
    return {
      subject: `Thank you for registering: ${ev.name}`,
      text: `Hi ${f['Full Name'].split(' ')[0]},\n\nThank you for registering for ${ev.name}! We have received your registration and can't wait to see you there.\n\n${lines.map((l) => `${l[0]}: ${l[1]}`).join('\n')}\n\nIf you need to change anything, just reply to this email or message us on WhatsApp ${BRAND.whatsapp}.\n\nMany Cultures. One Community.\n${BRAND.name}`,
      html: wrap('Thank you for registering!', `<p>Hi ${firstName(f['Full Name'])},</p><p>Thank you for registering for <b>${esc(ev.name)}</b>. We have received your registration and can't wait to see you there.</p>
<table style="border-collapse:collapse;margin:12px 0">${lines.map((l) => `<tr><td style="padding:4px 14px 4px 0;color:#6b4a5e">${esc(l[0])}</td><td style="padding:4px 0"><b>${esc(l[1])}</b></td></tr>`).join('')}</table>
<p>If you need to change anything, just reply to this email or message us on WhatsApp ${esc(BRAND.whatsapp)}.</p>`),
    }
  }
  return {
    subject: 'Thank you for applying to be a stallholder',
    text: `Hi ${f['Full Name'].split(' ')[0]},\n\nThank you for registering your interest in becoming a stallholder with ${BRAND.name}! We have received the application for ${f['Business Name']}${f['Preferred Event'] ? ` (${f['Preferred Event']})` : ''} and our team will review it and be in touch soon.\n\nIf you have any questions, reply to this email or message us on WhatsApp ${BRAND.whatsapp}.\n\nMany Cultures. One Community.\n${BRAND.name}`,
    html: wrap('Thank you for applying!', `<p>Hi ${firstName(f['Full Name'])},</p><p>Thank you for registering your interest in becoming a stallholder with ${BRAND.name}. We have received the application for <b>${esc(f['Business Name'])}</b>${f['Preferred Event'] ? ` (${esc(f['Preferred Event'])})` : ''} and our team will review it and be in touch soon.</p>
<p>If you have any questions, reply to this email or message us on WhatsApp ${esc(BRAND.whatsapp)}.</p>`),
  }
}

/* Heads-up for the organiser with every submitted detail. */
function organiserEmail(v) {
  const rows = Object.entries(v.fields), ev = v.event
  const label = v.kind === 'registration' ? `Event registration: ${ev.name}` : 'Stallholder application'
  return {
    subject: `New ${label}`,
    text: `${label}\n\n${rows.map(([k, x]) => `${k}: ${x}`).join('\n')}`,
    html: wrap(`New ${label}`, `<table style="border-collapse:collapse">${rows.map(([k, x]) => `<tr><td style="padding:4px 14px 4px 0;color:#6b4a5e;vertical-align:top">${esc(k)}</td><td style="padding:4px 0">${esc(x)}</td></tr>`).join('')}</table><p style="color:#6b4a5e;font-size:13px">Reply to this email to answer them directly.</p>`),
  }
}

const rateKey = (pepper, type, value) => crypto.createHmac('sha256', pepper).update(`${type}:${value}`).digest('hex').slice(0, 40)

/* Counter in a fixed window. Returns the new record, or null when the limit is reached. */
function bump(rec, now, limit) {
  const r = rec && now - rec.windowStart < LIMITS.WINDOW_MS ? rec : { windowStart: now, count: 0 }
  if (r.count >= limit) return null
  return { windowStart: r.windowStart, count: r.count + 1 }
}

module.exports = { BRAND, LIMITS, clean, esc, validate, userEmail, organiserEmail, rateKey, bump }
