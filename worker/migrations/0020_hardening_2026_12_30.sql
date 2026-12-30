-- Iqra hardening (2026-12-30) — defensive-review follow-ups
--
-- 1. auth_codes: Google / Kakao sign-in no longer puts the session token in the redirect URL.
--    The callback redirects with a random single-use code (60 s TTL) that the SPA exchanges via
--    POST /api/auth/code, bound to the browser's own verifier (`verifier_hash`).
-- 2. used_tg_open: a signed Telegram «Iqra'ni ochish» token (?tg_open=) is one-time — its jti is
--    recorded until the token expires so a replayed URL cannot open a second session.
-- 3. used_tg_hashes: a Telegram Login Widget payload hash is accepted once inside the replay window.
-- 4. telegram_login_codes.browser_hash: the one-tap Telegram deep-link code is bound to the browser
--    that requested it (SHA-256 of the secret + the browser nonce), like the email codes.
-- 5. certificates.source: certificates hold the learner's own mock-test result ('self'), recorded
--    honestly so QR verification never claims a server-graded exam.
CREATE TABLE IF NOT EXISTS auth_codes (
  code_hash     TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL,
  verifier_hash TEXT NOT NULL,
  expires_at    INTEGER NOT NULL,
  created_at    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auth_codes_expires ON auth_codes(expires_at);

CREATE TABLE IF NOT EXISTS used_tg_open (
  jti        TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_used_tg_open_expires ON used_tg_open(expires_at);

CREATE TABLE IF NOT EXISTS used_tg_hashes (
  hash       TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_used_tg_hashes_expires ON used_tg_hashes(expires_at);

ALTER TABLE telegram_login_codes ADD COLUMN browser_hash TEXT;

ALTER TABLE certificates ADD COLUMN source TEXT NOT NULL DEFAULT 'self';
