'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const core = require('../adminCore')

test('allowlist parsing trims and compares addresses without case sensitivity', () => {
  const allowlist = core.parseAllowlist(' Admin@culture.test, second@culture.test ')
  assert.deepEqual(allowlist, ['admin@culture.test', 'second@culture.test'])
  assert.equal(core.isAllowlisted('ADMIN@culture.test', allowlist), true)
  assert.equal(core.isAllowlisted('other@culture.test', allowlist), false)
  assert.equal(core.isAllowlisted('', allowlist), false)
})

test('password-authenticated admin sessions expire after the configured lifetime', () => {
  const now = 1_000_000
  assert.equal(core.isFreshSession(now - 10, now), true)
  assert.equal(core.isFreshSession(now - core.SESSION_MAX_SEC, now), true)
  assert.equal(core.isFreshSession(now - core.SESSION_MAX_SEC - 1, now), false)
  assert.equal(core.isFreshSession(now + 1, now), false)
  assert.equal(core.sessionExpiresAt(now - 10), (now - 10 + core.SESSION_MAX_SEC) * 1000)
})
