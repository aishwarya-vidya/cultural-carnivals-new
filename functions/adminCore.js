'use strict'

const SESSION_MAX_SEC = 12 * 60 * 60

const parseAllowlist = (value) => String(value || '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean)
const isAllowlisted = (email, allowlist) => !!email && allowlist.includes(String(email).toLowerCase())
const isFreshSession = (authTime, nowSec) =>
  Number.isSafeInteger(authTime) && Number.isSafeInteger(nowSec) && authTime <= nowSec && nowSec - authTime <= SESSION_MAX_SEC
const sessionExpiresAt = (authTime) => (authTime + SESSION_MAX_SEC) * 1000

module.exports = { SESSION_MAX_SEC, parseAllowlist, isAllowlisted, isFreshSession, sessionExpiresAt }
