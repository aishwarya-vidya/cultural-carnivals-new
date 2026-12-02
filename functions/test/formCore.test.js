'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const f = require('../formCore')

const reg = { kind: 'registration', fields: { 'Full Name': 'Asha Rao', 'Email Address': 'Asha@Example.com', 'Number of Guests': '3' },
  event: { name: 'Chelmsford Shopping Fair', date: '20 December 2026', time: '10 AM – 5 PM', venue: 'Great Baddow Millennium Centre', addr: 'CM2 9RL, UK' } }
const stall = { kind: 'stallholder', fields: { 'Full Name': 'Ravi K', 'Business Name': 'Spice Hub', 'Contact Number': '0750', 'Email Address': 'ravi@x.co.uk', 'Product and Business Description': 'Snacks' } }

test('valid registration is normalised', () => {
  const v = f.validate(reg)
  assert.equal(v.ok, true); assert.equal(v.fields['Email Address'], 'asha@example.com')
})
test('rejects bad input', () => {
  assert.equal(f.validate({ ...reg, fields: { ...reg.fields, 'Email Address': 'nope' } }).ok, false)
  assert.equal(f.validate({ ...reg, fields: { ...reg.fields, 'Number of Guests': '0' } }).ok, false)
  assert.equal(f.validate({ ...reg, fields: { ...reg.fields, 'Full Name': '' } }).ok, false)
  assert.equal(f.validate({ ...reg, event: {} }).ok, false)
  assert.equal(f.validate({ kind: 'other', fields: {} }).ok, false)
  assert.equal(f.validate({ ...reg, fields: { ...reg.fields, 'Email Address': 'a@b.com,evil@x.com' } }).ok, false) // no multi-recipient tricks
})
test('unknown fields are dropped and long text is cut', () => {
  const v = f.validate({ ...stall, fields: { ...stall.fields, Evil: 'x', 'Product and Business Description': 'a'.repeat(5000) } })
  assert.equal(v.fields.Evil, undefined); assert.equal(v.fields['Product and Business Description'].length, 1500)
})
test('thank-you emails say thanks and escape user HTML', () => {
  const r = f.userEmail(f.validate(reg)); assert.match(r.subject, /Thank you for registering/); assert.match(r.text, /Chelmsford Shopping Fair/)
  const s = f.userEmail(f.validate(stall)); assert.match(s.subject, /Thank you/); assert.match(s.html, /Spice Hub/)
  const x = f.validate({ ...stall, fields: { ...stall.fields, 'Full Name': '<img src=x onerror=alert(1)>', 'Business Name': '<b>x</b>' } })
  assert.ok(!f.userEmail(x).html.includes('<img')); assert.ok(!f.organiserEmail(x).html.includes('<b>x'))
})
test('rate limit window', () => {
  let rec = null
  for (let i = 0; i < 3; i++) rec = f.bump(rec, 1000 + i, 3)
  assert.equal(f.bump(rec, 2000, 3), null)
  assert.deepEqual(f.bump(rec, 1000 + f.LIMITS.WINDOW_MS + 1, 3).count, 1)
})
