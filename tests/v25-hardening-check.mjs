#!/usr/bin/env node
/**
 * v25 hardening checks (2026-12-30) — the defensive-review fixes.
 *
 *   1. PBKDF2 100,000 iterations + transparent rehash of legacy 5,000-iteration hashes
 *   2. Password policy (10–128 chars, common passwords refused)
 *   3. H-1 — markEmailVerified clears a parked password/handle/referral; unverified signup row replaced
 *   4. M-4 — no fallback secrets; requireSecret fails closed
 *   5. M-1 — OAuth one-time code bound to the browser verifier; no ?token= adoption in the SPA
 *   6. H-2 — Telegram one-tap login code bound to the browser nonce; TTL 3 min; POST-only; rate-limited
 *   7. M-6 — Telegram Login Widget 10-minute window + one-time hash; tg_open jti single-use
 *   8. L-2/L-3 — server-side video catalogue for /api/video-ai and /api/studio/pack
 *   9. M-3 — certificates reported honestly (self-reported mock, verified: false)
 *  10. M-5 — referral caps, reciprocal guard, rate limit
 *  11. R-1 — /api/agent/chat body cap raised for signed-in attachments
 *  12. L-11 / L-12 — CSP without unsafe-inline, theme-boot.js, workers_dev = false
 *  13. Hygiene — no detail leakage, no fallback constants, no leftover PII/dev hosts, migration 0020
 *
 *   node tests/v25-hardening-check.mjs
 */
import { buildSync } from 'esbuild'
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const read = (p) => readFileSync(resolve(root, p), 'utf8')

async function bundle(entry, name = 'v25-entry.ts') {
  const out = buildSync({
    stdin: { contents: entry, resolveDir: root, loader: 'ts', sourcefile: name },
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    write: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
  })
  const dir = mkdtempSync(join(tmpdir(), 'iqra-v25-'))
  const file = join(dir, 'bundle.mjs')
  writeFileSync(file, out.outputFiles[0].text)
  return import(`file://${file}`)
}

let failures = 0
const ok = (name, condition, detail = '') => {
  if (condition) console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

const auth = await bundle(
  `
export {
  hashPassword, hashPasswordLegacy, verifyPassword, passwordIterations, needsPasswordRehash,
  passwordPolicyError, PBKDF2_ITERATIONS, PASSWORD_MIN, PASSWORD_MAX,
  signInWithPassword, markEmailVerified, signUpWithPassword, requireSecret, linkSecret,
  issueAuthCode, redeemAuthCode, oauthVerifierHash, AUTH_CODE_TTL_MS,
  consumeTelegramOpenJti, consumeTelegramHash, TELEGRAM_MAX_AGE_SECONDS, browserNonceHash,
} from './worker/src/auth.ts'
`,
  'v25-auth-entry.ts',
)
const tg = await bundle(
  `
export {
  telegramLoginInit, telegramLoginTake, TELEGRAM_LOGIN_TTL_MS,
  makeTelegramOpenToken, parseTelegramOpenToken,
} from './worker/src/telegramBot.ts'
export { videoUnitById, studioVideoById, VIDEO_UNITS, STUDIO_VIDEOS } from './worker/src/videoCatalogue.ts'
export { readJson, MAX_BODY } from './worker/src/http.ts'
`,
  'v25-tg-entry.ts',
)

/* ── 1. PBKDF2 100k + legacy rehash ─────────────────────────────────────── */
console.log('\n1. PBKDF2 100,000 iterations + transparent rehash')
{
  ok('PBKDF2_ITERATIONS is 100,000 (Workers max)', auth.PBKDF2_ITERATIONS === 100_000)
  const fresh = await auth.hashPassword('Correct-Horse-9')
  ok('new hash is stored as pbkdf2$100000$salt$hash', /^pbkdf2\$100000\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/.test(fresh), fresh.slice(0, 22))
  ok('new hash verifies the right password and refuses a wrong one', (await auth.verifyPassword('Correct-Horse-9', fresh)) === true && (await auth.verifyPassword('Wrong-Horse-9', fresh)) === false)
  ok('needsPasswordRehash is false for a 100k hash', auth.needsPasswordRehash(fresh) === false && auth.passwordIterations(fresh) === 100_000)

  const legacy = await auth.hashPasswordLegacy('old-pass-1234', 5_000)
  ok('legacy pbkdf2$5000$ hash still verifies (existing users never locked out)', legacy.startsWith('pbkdf2$5000$') && (await auth.verifyPassword('old-pass-1234', legacy)) === true)
  ok('legacy hash is flagged for rehash', auth.needsPasswordRehash(legacy) === true && auth.passwordIterations(legacy) === 5_000)

  const updates = []
  const row = { id: 'u-legacy', email: 'learner@example.test', name: 'Learner', password_hash: legacy }
  const env = {
    SESSION_SECRET: 'unit-test-secret',
    DB: {
      prepare(sql) {
        const api = {
          args: [],
          bind(...a) { api.args = a; return api },
          async first() { return /FROM users WHERE email = \?1/.test(sql) ? { ...row } : null },
          async run() { updates.push({ sql, args: api.args }); return { meta: { changes: 1 } } },
        }
        return api
      },
    },
  }
  const signed = await auth.signInWithPassword(env, 'learner@example.test', 'old-pass-1234')
  const upgrade = updates.find((u) => /UPDATE users SET password_hash/.test(u.sql))
  ok('successful sign-in with a legacy hash returns the user', signed && signed.id === 'u-legacy')
  ok('successful sign-in re-hashes the legacy password at 100,000 iterations', Boolean(upgrade) && String(upgrade.args[0]).startsWith('pbkdf2$100000$') && upgrade.args[1] === 'u-legacy' && (await auth.verifyPassword('old-pass-1234', String(upgrade.args[0]))))
  const bad = await auth.signInWithPassword(env, 'learner@example.test', 'nope-nope-nope')
  ok('wrong password is refused without a rehash write', bad === null && updates.filter((u) => /UPDATE users SET password_hash/.test(u.sql)).length === 1)
  ok('over-long password (>128) is refused before PBKDF2', (await auth.signInWithPassword(env, 'learner@example.test', 'x'.repeat(129))) === null)
}

/* ── 2. Password policy ─────────────────────────────────────────────────── */
console.log('\n2. Password policy (L-1)')
{
  ok('min 10 / max 128', auth.PASSWORD_MIN === 10 && auth.PASSWORD_MAX === 128)
  ok('9-char password refused (weak_password)', auth.passwordPolicyError('Abcdef123') === 'weak_password')
  ok('common password refused', auth.passwordPolicyError('password123') === 'weak_password' && auth.passwordPolicyError('PASSWORD123') === 'weak_password')
  ok('129-char password refused (password_too_long)', auth.passwordPolicyError('a'.repeat(129)) === 'password_too_long')
  ok('a 12-char non-common password passes', auth.passwordPolicyError('Correct-Horse-9') === null)
}

/* ── 3. H-1 pre-hijacking fix ───────────────────────────────────────────── */
console.log('\n3. H-1 — parked unverified row cannot keep a password/handle/referral')
{
  const calls = []
  const env = {
    DB: {
      prepare(sql) {
        const api = { args: [], bind(...a) { api.args = a; return api }, async run() { calls.push({ sql, args: api.args }); return { meta: { changes: 1 } } } }
        return api
      },
    },
  }
  await auth.markEmailVerified(env, 'u-victim')
  const sql = calls[0]?.sql || ''
  ok('markEmailVerified clears password_hash on the 0→1 flip', /password_hash = CASE WHEN email_verified = 0 THEN '' ELSE password_hash END/.test(sql))
  ok('markEmailVerified also clears parked handle and referred_by', /handle = CASE WHEN email_verified = 0 THEN NULL ELSE handle END/.test(sql) && /referred_by = CASE WHEN email_verified = 0 THEN NULL ELSE referred_by END/.test(sql))
  ok('markEmailVerified sets email_verified = 1 for the given user id', /UPDATE users SET email_verified = 1/.test(sql) && calls[0].args[0] === 'u-victim')

  // signUpWithPassword replaces an existing unverified row (DELETE … email_verified = 0) instead of refusing.
  const authSrc = read('worker/src/auth.ts')
  ok('signUpWithPassword deletes a parked unverified row before creating a fresh one', /DELETE FROM users WHERE id = \?1 AND email_verified = 0/.test(authSrc) && authSrc.includes('if (Number(exists.email_verified) === 1) return { ok: false as const, code: \'email_taken\' }'))
  const idx = read('worker/src/index.ts')
  ok('signup no longer attaches handle/referral before verification (L-7); verify-signup attaches them after proof', !/if \(wanted\) await claimHandle\(env, res\.user\.id, wanted\)/.test(idx) && idx.includes('if (wantedHandle) await claimHandle(env, row.id, wantedHandle)') && idx.includes("await attachReferral(env, row.id, body?.ref)"))
  ok('daily cron purges unverified rows older than 48 h', idx.includes('export async function runMaintenance') && idx.includes("DELETE FROM users WHERE email_verified = 0 AND created_at < ?1") && idx.includes('now - 48 * 3_600_000'))
  const apiTs = read('src/lib/api.ts')
  ok('client sends handle/ref with verifySignup, not with signup', apiTs.includes('pendingSignupHandle') && apiTs.includes('pendingSignupRef') && !/body: \{ email, password, name, handle/.test(apiTs) && apiTs.includes('handle: pendingSignupHandle || undefined') && apiTs.includes('ref: pendingSignupRef || pendingRef() || undefined'))
}

/* ── 4. M-4 fail closed without SESSION_SECRET ──────────────────────────── */
console.log('\n4. M-4 — no fallback secrets; requireSecret fails closed')
{
  let threw = ''
  try { auth.requireSecret({}) } catch (e) { threw = String(e?.message || e) }
  ok('requireSecret({}) throws session_secret_missing', threw === 'session_secret_missing')
  let threw2 = ''
  try { auth.linkSecret({}) } catch (e) { threw2 = String(e?.message || e) }
  ok('linkSecret({}) throws instead of returning a constant', threw2 === 'session_secret_missing')
  const authSrc = read('worker/src/auth.ts')
  const botSrc = read('worker/src/telegramBot.ts')
  ok('no insecure-fallback constants remain in worker/src', !authSrc.includes('insecure-fallback') && !botSrc.includes('insecure-fallback') && !read('worker/src/index.ts').includes('insecure-fallback'))
  const idx0 = read('worker/src/index.ts')
  ok('index maps session_secret_missing to 503 server_not_configured', idx0.includes('session_secret_missing') && idx0.includes("503, 'server_not_configured'"))
  ok('legacy SHA-256 session lookup is limited to pre-cutoff rows', authSrc.includes('LEGACY_SESSION_CUTOFF') && authSrc.includes('legacy && Number(row.created_at || 0) >= LEGACY_SESSION_CUTOFF'))
}

/* ── 5. M-1 OAuth one-time code bound to browser verifier ───────────────── */
console.log('\n5. M-1 — OAuth one-time code (no session token in URL)')
{
  const secret = 'unit-test-secret'
  const env = { SESSION_SECRET: secret, DB: authCodeDb() }
  const verifierA = 'verifier-aaaaaaaaaaaaaaaaaaaa'
  const verifierB = 'verifier-bbbbbbbbbbbbbbbbbbbb'
  const vh = await auth.oauthVerifierHash(secret, verifierA)
  const now = 1_800_000_000_000
  const code = await auth.issueAuthCode(env, 'user-1', vh, now)
  ok('auth code is a random token, not a session token', typeof code === 'string' && code.length >= 24 && !code.includes('user-1'))
  ok('redeem with the right verifier returns the user id', (await auth.redeemAuthCode(env, code, verifierA, now + 1000)) === 'user-1')
  ok('auth code is single-use (second redeem fails)', (await auth.redeemAuthCode(env, code, verifierA, now + 1000)) === null)
  const code2 = await auth.issueAuthCode(env, 'user-2', vh, now)
  ok('wrong browser verifier is refused', (await auth.redeemAuthCode(env, code2, verifierB, now + 1000)) === null)
  ok('code is still redeemable by the right verifier after a failed attempt', (await auth.redeemAuthCode(env, code2, verifierA, now + 1000)) === 'user-2')
  const code3 = await auth.issueAuthCode(env, 'user-3', vh, now)
  ok('expired code (60 s TTL) is refused', auth.AUTH_CODE_TTL_MS === 60_000 && (await auth.redeemAuthCode(env, code3, verifierA, now + 61_000)) === null)

  const idx = read('worker/src/index.ts')
  ok('Google + Kakao callbacks redirect with ?auth=ok&code= (never ?token=)', !idx.includes('auth=ok&token=') && idx.includes('auth=ok&code=') && idx.includes('await issueAuthCode(env, user.id, vhashGoogle)') && idx.includes('await issueAuthCode(env, user.id, vhashKakao)'))
  ok('POST /api/auth/code exchanges the code with the verifier', idx.includes("path === '/api/auth/code'") && idx.includes('redeemAuthCode(env, code, verifier)'))
  ok('OAuth start hashes the v= verifier into the state', idx.includes("searchParams.get('v')") && idx.includes('oauthVerifierHash(requireSecret(env), verifierG)') && idx.includes('oauthVerifierHash(requireSecret(env), verifierK)'))
  const apiTs = read('src/lib/api.ts')
  ok('SPA never adopts ?token= from the URL; it exchanges ?code= with the stored verifier', !apiTs.includes("searchParams.get('token')") && apiTs.includes("oauthCode = url.searchParams.get('code')") && apiTs.includes("call<AuthReply>('/api/auth/code'") && apiTs.includes('verifier: readOauthVerifier()'))
  ok('OAuth sign-in and link URLs carry the browser verifier v=', apiTs.includes('oauthVerifier()') && apiTs.includes('/api/auth/google?v=${encodeURIComponent(oauthVerifier())}') && apiTs.includes('/api/auth/kakao?v=${encodeURIComponent(oauthVerifier())}') && apiTs.includes("}v=${encodeURIComponent(oauthVerifier())}`"))
  ok('tg_open guard: an existing different signed-in account is never silently replaced', apiTs.includes('mine.user.id !== res.user.id') && apiTs.includes('await bootCloud()'))
  ok('sensitive params are stripped with history.replaceState', apiTs.includes("url.searchParams.delete('code')") && apiTs.includes("url.searchParams.delete('token')") && apiTs.includes("url.searchParams.delete('tg_login')") && apiTs.includes("url.searchParams.delete('tg_open')"))
}

/* ── 6. H-2 Telegram one-tap login bound to the browser ─────────────────── */
console.log('\n6. H-2 — Telegram deep-link login bound to the requesting browser')
{
  ok('TTL shortened to 3 minutes', tg.TELEGRAM_LOGIN_TTL_MS === 3 * 60_000)
  const env = { SESSION_SECRET: 'unit-test-secret', DB: tgDb() }
  let threw = ''
  try { await tg.telegramLoginInit(env, null, '') } catch (e) { threw = String(e?.message || e) }
  ok('telegramLoginInit refuses an empty browser nonce', threw === 'browser_required')

  const start = await tg.telegramLoginInit(env, 'user-7', 'browser-A')
  ok('init returns login_ code, deep link, 3-min ttl and 4-char suffix', start.code.startsWith('login_') && start.deepLink === `https://t.me/iqra_uz_bot?start=${start.code}` && start.expiresInMs === 180_000 && start.codeSuffix === start.code.slice(-4))
  ok('poll from another browser is rejected (wrong_browser)', (await tg.telegramLoginTake(env, start.code, 'browser-B')).status === 'wrong_browser')
  ok('poll with no nonce is rejected', (await tg.telegramLoginTake(env, start.code, '')).status === 'wrong_browser')
  ok('poll from the same browser is pending before Telegram confirms', (await tg.telegramLoginTake(env, start.code, 'browser-A')).status === 'pending')

  const row = env.DB.__rows.get(start.code)
  row.status = 'done'
  row.user_id = 'user-7'
  row.session_token = 'sess-token-xyz'
  const done = await tg.telegramLoginTake(env, start.code, 'browser-A')
  ok('after the bot confirms, the requesting browser receives the session once', done.status === 'done' && done.userId === 'user-7' && done.token === 'sess-token-xyz')
  ok('a second browser still cannot redeem the done code (wrong_browser)', (await tg.telegramLoginTake(env, start.code, 'browser-B')).status === 'wrong_browser')

  const idx = read('worker/src/index.ts')
  const botSrc = read('worker/src/telegramBot.ts')
  ok('telegram-init is POST-only, IP rate-limited (10/h) and requires a browser nonce', idx.includes("if (path === '/api/auth/telegram-init')") && idx.includes("if (request.method !== 'POST') return fail(405") && idx.includes('tginit:ip:') && idx.includes("if (!browser) return fail(400, 'bad_browser'"))
  ok('telegram-poll passes the browser nonce and maps wrong_browser to 401', idx.includes("searchParams.get('browser')") && idx.includes('telegramLoginTake(env, code, browser)') && idx.includes("taken.status === 'wrong_browser'") && idx.includes("fail(401, 'wrong_browser'"))
  ok('telegram_login_codes stores browser_hash and the poll compares it in constant time', botSrc.includes('browser_hash') && botSrc.includes('safeEqual(storedHash, await browserNonceHash(linkSecret(env), nonce))'))
  const apiTs = read('src/lib/api.ts')
  ok('client sends browser nonce on telegram-init and telegram-poll, shows the code suffix', apiTs.includes("body: { browser: browserNonce() }") && apiTs.includes('&browser=${encodeURIComponent(browserNonce())}') && read('src/components/TelegramLoginSheet.tsx').includes('codeSuffix'))
  ok('bot confirmation message shows the last 4 characters of the code', botSrc.includes('code.slice(-4)'))
}

/* ── 7. M-6 Login Widget replay window + tg_open single-use ─────────────── */
console.log('\n7. M-6 — Login Widget replay window + single-use tg_open')
{
  ok('TELEGRAM_MAX_AGE_SECONDS tightened to 10 minutes', auth.TELEGRAM_MAX_AGE_SECONDS === 600)
  const used = new Map()
  const env = {
    SESSION_SECRET: 'unit-test-secret',
    DB: {
      prepare(sql) {
        const api = {
          args: [],
          bind(...a) { api.args = a; return api },
          async run() {
            if (/INSERT OR IGNORE INTO used_tg_hashes/.test(sql)) {
              if (used.has(api.args[0])) return { meta: { changes: 0 } }
              used.set(api.args[0], api.args[1]); return { meta: { changes: 1 } }
            }
            return { meta: { changes: 1 } }
          },
        }
        return api
      },
    },
  }
  const first = await auth.consumeTelegramHash(env, 'abc123', Date.now() + 60_000)
  const second = await auth.consumeTelegramHash(env, 'abc123', Date.now() + 60_000)
  ok('a Login Widget payload hash is accepted once, then reported as replay', first === 'ok' && second === 'replay')
  const idx = read('worker/src/index.ts')
  ok('POST /api/auth/telegram consumes the hash and refuses a replay', idx.includes('consumeTelegramHash(') && idx.includes("'telegram_replayed'"))

  const token = await tg.makeTelegramOpenToken({ SESSION_SECRET: 'unit-test-secret' }, 'user-42', 1_800_000_000_000)
  const parsed = await tg.parseTelegramOpenToken({ SESSION_SECRET: 'unit-test-secret' }, token, 1_800_000_001_000)
  ok('tg_open token carries a random jti and expiry', Boolean(parsed?.jti) && parsed.userId === 'user-42' && parsed.expiresAt > 1_800_000_000_000)
  const seen = new Map()
  const jtiEnv = {
    DB: {
      prepare(sql) {
        const api = {
          args: [],
          bind(...a) { api.args = a; return api },
          async run() {
            if (/INSERT OR IGNORE INTO used_tg_open/.test(sql)) {
              if (seen.has(api.args[0])) return { meta: { changes: 0 } }
              seen.set(api.args[0], api.args[1]); return { meta: { changes: 1 } }
            }
            return { meta: { changes: 1 } }
          },
        }
        return api
      },
    },
  }
  ok('tg_open jti can be redeemed once only', (await auth.consumeTelegramOpenJti(jtiEnv, parsed.jti, parsed.expiresAt)) === true && (await auth.consumeTelegramOpenJti(jtiEnv, parsed.jti, parsed.expiresAt)) === false)
  ok('worker tg-open route enforces the one-time jti', idx.includes('consumeTelegramOpenJti(env, parsed.jti, parsed.expiresAt)') && idx.includes("'tg_open_used'"))
}

/* ── 8. L-2 / L-3 server-side video catalogue ───────────────────────────── */
console.log('\n8. L-2 / L-3 — strict videoId validation from the shipped catalogue')
{
  ok('catalogue has 30 unit videos and 38 studio videos', Object.keys(tg.VIDEO_UNITS).length === 30 && Object.keys(tg.STUDIO_VIDEOS).length === 38)
  ok('known unit id resolves with server-side title/yt', tg.videoUnitById('c1-1')?.title === '1과 안녕하세요' && tg.videoUnitById('c1-1')?.yt === 'cHG_dOeNFyg')
  ok('unknown ids resolve to null (400)', tg.videoUnitById('../../etc') === null && tg.videoUnitById('made-up-id') === null && tg.studioVideoById('zzz') === null)
  ok('known studio id resolves with its YouTube id', tg.studioVideoById('s1')?.yt === 'I9RlXhc90Gk' && tg.studioVideoById('s1')?.title_uz.startsWith('1-dars'))
  const unitsSrc = read('src/data/videos.ts')
  const unitIds = [...unitsSrc.matchAll(/unit:\s*'([^']+)'/g)].map((m) => m[1]).sort()
  const studioSrc = read('src/data/videoStudio.ts')
  const studioBody = studioSrc.slice(studioSrc.indexOf('export const STUDIO: StudioVideo[] = ['))
  const studioIds = [...studioBody.matchAll(/\bid:\s*'([^']+)'/g)].map((m) => m[1]).sort()
  ok('catalogue stays in sync with src/data/videos.ts', JSON.stringify(unitIds) === JSON.stringify(Object.keys(tg.VIDEO_UNITS).sort()))
  ok('catalogue stays in sync with src/data/videoStudio.ts', JSON.stringify(studioIds) === JSON.stringify(Object.keys(tg.STUDIO_VIDEOS).sort()))
  const idx = read('worker/src/index.ts')
  ok('/api/video-ai takes videoId + title from the catalogue', idx.includes("videoUnitById(str(body?.videoId, 40))") && idx.includes('const title = knownUnit.title') && idx.includes("if (!knownUnit) return fail(400, 'bad_request', 'Unknown videoId'"))
  ok('/api/studio/pack validates videoId and YouTube id against the catalogue', idx.includes("studioVideoById(str(body?.videoId, 40))") && idx.includes("yt !== knownStudio.yt") && idx.includes('knownStudio.title_uz'))
}

/* ── 9. M-3 honest certificates ─────────────────────────────────────────── */
console.log('\n9. M-3 — certificates are self-reported mock records')
{
  const v7 = read('worker/src/v7.ts')
  ok('public GET /api/certificates/:id returns verified:false, selfReported:true', v7.includes('verified: false') && v7.includes('selfReported: true') && v7.includes("verification: 'self_reported_mock'"))
  ok('certificate POST stores source=self', v7.includes("issued_at, source)") && v7.includes("VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,'self')"))
  const ui = read('src/screens/CertificateVerify.tsx')
  ok('QR page shows the self-reported mock notice instead of a verified check', ui.includes('cert-self-reported') && ui.includes('O‘z hisobotidagi sinov natijasi') && ui.includes('setSelfReported'))
}

/* ── 10. M-5 referral caps & anti-ring ──────────────────────────────────── */
console.log('\n10. M-5 — referral credit caps, reciprocal guard, rate limit')
{
  const v7 = read('worker/src/v7.ts')
  ok('referral cap constant is 10', v7.includes('export const REFERRAL_MAX_PER_REFERRER = 10'))
  ok('creditPendingReferral refuses over-cap referrers and reciprocal pairs', v7.includes('Number(referrer.referral_count ?? 0) >= REFERRAL_MAX_PER_REFERRER') && v7.includes('if (referrer.referred_by && String(referrer.referred_by) === userId) return false'))
  ok('referrer credit is a conditional atomic update under the cap', v7.includes('referral_count = referral_count + 1 WHERE id = ?2 AND referral_count < ?3'))
  ok('attachReferral refuses a reciprocal pair', v7.includes("if (r?.referred_by && String(r.referred_by) === userId) return false"))
  ok('/api/referral/claim is rate-limited per IP and per user', v7.includes('refclaim:ip:') && v7.includes('refclaim:u:'))
}

/* ── 11. R-1 agent attachment body cap ──────────────────────────────────── */
console.log('\n11. R-1 — /api/agent/chat accepts signed-in attachments (17 MB cap)')
{
  const small = new Request('https://api.test/api/agent/chat', { method: 'POST', body: JSON.stringify({ message: 'hi' }) })
  const parsedSmall = await tg.readJson(small)
  ok('readJson still parses a small body with the default 400 KB cap', parsedSmall.message === 'hi' && tg.MAX_BODY === 400_000)

  const big = 'x'.repeat(500_000)
  let defaultRejected = ''
  try { await tg.readJson(new Request('https://api.test/api/agent/chat', { method: 'POST', body: `{"message":"${big}"}` })) } catch (e) { defaultRejected = String(e?.message || e) }
  ok('default cap rejects a 500 KB JSON body (too_large)', defaultRejected === 'too_large')
  const roomy = await tg.readJson(new Request('https://api.test/api/agent/chat', { method: 'POST', body: `{"message":"${big.slice(0, 400_000)}"}` }), 17_000_000)
  ok('a raised cap lets the same body through for signed-in learners', roomy.message.length === 400_000)

  const idx = read('worker/src/index.ts')
  ok('apiAgent resolves the user before reading and caps guests at 400 KB, learners at 17 MB', idx.indexOf('const user = await sessionUser(request, env).catch(() => null)\n  const body = await readJson(request, user ? MAX_AGENT_BODY : undefined)') > 0 && idx.includes('MAX_AGENT_BODY'))
}

/* ── 12. L-11 / L-12 CSP + workers_dev ──────────────────────────────────── */
console.log('\n12. L-11 / L-12 — CSP without unsafe-inline, theme-boot.js, workers_dev=false')
{
  const headers = read('public/_headers')
  ok("CSP script-src has no 'unsafe-inline' but keeps telegram.org", /script-src 'self' https:\/\/telegram\.org/.test(headers) && !/script-src[^;]*unsafe-inline/.test(headers))
  ok('theme script is an external same-origin file', existsSync(resolve(root, 'public/theme-boot.js')) && read('index.html').includes('<script src="/theme-boot.js"></script>'))
  const inline = [...read('index.html').matchAll(/<script(?![^>]*\bsrc=)([^>]*)>/g)].map((m) => m[1] || '')
  ok('no executable inline <script> remains in index.html (ld+json data block only)', inline.every((attrs) => /application\/ld\+json/.test(attrs)) && inline.length >= 1)
  ok('service worker pre-caches /theme-boot.js', read('public/sw.js').includes("'/theme-boot.js'"))
  ok('wrangler.toml sets workers_dev = false with the single-ingress note', /^workers_dev = false$/m.test(read('worker/wrangler.toml')))
}

/* ── 13. Hygiene, docs, migration ───────────────────────────────────────── */
console.log('\n13. Hygiene, docs and migration 0020')
{
  const idx = read('worker/src/index.ts')
  const botSrc = read('worker/src/telegramBot.ts')
  ok('AI error bodies no longer carry a detail field', !idx.includes('detail: lastFailure') && !idx.includes('detail: String(error)') && !read('worker/src/publicChat.ts').includes('detail:') && !botSrc.includes('detail:') && !read('worker/src/writing.ts').includes('detail:'))
  ok('health no longer exposes model names', !idx.includes('model: env.AI_MODEL') && !idx.includes('tts: \'edge-neural'))
  ok('CSRF guard also refuses Sec-Fetch-Site: cross-site', idx.includes("request.headers.get('Sec-Fetch-Site')") && idx.includes("site === 'cross-site'"))
  ok('raw IPs are hashed in public chat and contact (clientKey)', read('worker/src/publicChat.ts').includes('clientKey(request)') && !read('worker/src/publicChat.ts').includes('clientIp(request)') && read('worker/src/contact.ts').includes('clientKey(request)') && !read('worker/src/contact.ts').includes('clientIp(request)'))
  ok('upload routes check Content-Length before formData (L-13)', idx.includes('await request.formData()') && idx.includes('declaredLength > MAX_FILE_BYTES + 2 * 1024 * 1024') && read('worker/src/reader.ts').includes('declaredLength > MAX_PDF_BYTES + 2 * 1024 * 1024'))
  ok('reader text append is capped (L-14)', read('worker/src/reader.ts').includes('MAX_PDF_TEXT_PAGES = 2000') && read('worker/src/reader.ts').includes('MAX_PDF_TEXT_JSON = 400_000'))
  ok('AI turns are refunded when the model fails (R-4)', idx.includes('refundAiTurn(env, user, spendSource)') && read('worker/src/writing.ts').includes('refundAiTurn(env, user, spend.source)') && read('worker/src/reader.ts').includes('refundAiTurn(env, user, spend.source)') && botSrc.includes('refundAiTurn'))
  ok('malformed % path segments return 400 via safeDecode (R-2)', read('worker/src/lib.ts').includes('export function safeDecode') && !/decodeURIComponent\((segs|parts|photoMatch|likeMatch|commentsMatch|postMatch|profileMatch|idMatch)/.test(read('worker/src/reader.ts') + read('worker/src/v7.ts')))
  ok('createUser only falls back on a UNIQUE race (R-3)', read('worker/src/auth.ts').includes("if (!message.includes('unique')) throw error"))
  ok('telegram notify/test are rate-limited (L-18)', botSrc.includes('tgnotify:u:') && botSrc.split('tgnotify:u:').length - 1 >= 2)
  ok('merge deletes the folded account pdf AI cache (L-17)', read('worker/src/auth.ts').includes("DELETE FROM book_ai_cache WHERE book_id LIKE ?1"))
  ok('account deletion also clears linked-email codes and auth_codes (L-17)', read('worker/src/account.ts').includes('identitiesOf(env, user.id)') && read('worker/src/account.ts').includes("'auth_codes'"))
  const v7 = read('worker/src/v7.ts')
  ok('social blocks cover comments, likes, comments POST and the public photo (L-6)', v7.includes("NOT EXISTS (SELECT 1 FROM social_blocks b WHERE b.blocker_id = ?1 AND b.blocked_id = c.user_id)") && /isBlocked\(env, user\.id, String\(post\.user_id\)\)/.test(v7) && v7.includes('isBlocked(env, viewer.id, String(row.user_id))'))

  const mig = read('worker/migrations/0020_hardening_2026_12_30.sql')
  ok('migration 0020 adds auth_codes, used_tg_open, used_tg_hashes, browser_hash, source', ['CREATE TABLE IF NOT EXISTS auth_codes', 'CREATE TABLE IF NOT EXISTS used_tg_open', 'CREATE TABLE IF NOT EXISTS used_tg_hashes', 'ALTER TABLE telegram_login_codes ADD COLUMN browser_hash', "ALTER TABLE certificates ADD COLUMN source"].every((s) => mig.includes(s)))

  const scripts = readdirSync(resolve(root, 'scripts')).filter((f) => f.endsWith('.py'))
  const bad = []
  for (const f of scripts) {
    const txt = read(`scripts/${f}`)
    if (/allen-ali\.workers\.dev/.test(txt) || /ali\.qa@gmail/.test(txt) || /de73aec6d2ef019c46bf2406deb3f538/.test(txt)) bad.push(f)
  }
  ok('no leftover personal Gmail, account id or workers.dev host in scripts/ (L-10)', bad.length === 0, bad.join(', '))
  const accountCheck = read('scripts/v9-account-check.py')
  ok('v9-account-check reads CF_ACCOUNT_ID from the environment', accountCheck.includes('os.environ.get("CF_ACCOUNT_ID"') && !accountCheck.includes('de73aec6'))

  const authDoc = read('docs/security/AUTH.md')
  const secDoc = read('SECURITY.md')
  ok('docs updated: PBKDF2 100,000 + rehash, one-time OAuth code, Telegram browser binding, honest certificates', authDoc.includes('100,000') && /re-?hash/i.test(authDoc) && authDoc.includes('POST /api/auth/code') && authDoc.includes('wrong_browser') && authDoc.includes("self_reported_mock") && secDoc.includes('100,000') && secDoc.includes('selfReported'))
}

/* ── fake D1 helpers ────────────────────────────────────────────────────── */
function authCodeDb() {
  const rows = new Map()
  return {
    prepare(sql) {
      const api = {
        args: [],
        bind(...a) { api.args = a; return api },
        async run() {
          if (/^INSERT INTO auth_codes/.test(sql.trim())) {
            const [hash, uid, vh, exp] = api.args
            rows.set(hash, { user_id: uid, verifier_hash: vh, expires_at: exp })
            return { meta: { changes: 1 } }
          }
          if (/^DELETE FROM auth_codes WHERE code_hash/.test(sql.trim())) {
            const had = rows.delete(api.args[0])
            return { meta: { changes: had ? 1 : 0 } }
          }
          return { meta: { changes: 1 } }
        },
        async first() {
          const r = rows.get(api.args[0])
          return r ? { ...r } : null
        },
      }
      return api
    },
  }
}

function tgDb() {
  const rows = new Map()
  return {
    __rows: rows,
    prepare(sql) {
      const api = {
        args: [],
        bind(...a) { api.args = a; return api },
        async run() {
          const s = sql.trim()
          if (/^INSERT INTO telegram_login_codes/.test(s)) {
            const [code, status, createdAt, targetUserId, browserHash] = api.args
            rows.set(code, {
              code, status, user_id: null, session_token: null, created_at: createdAt,
              target_user_id: targetUserId, browser_hash: browserHash, claimed_at: null,
            })
            return { meta: { changes: 1 } }
          }
          if (/^UPDATE telegram_login_codes SET status = 'claimed'/.test(s)) {
            const [code, now] = api.args
            const r = rows.get(code)
            if (r && r.status === 'done') { r.status = 'claimed'; r.claimed_at = now; return { meta: { changes: 1 } } }
            return { meta: { changes: 0 } }
          }
          if (/^DELETE FROM telegram_login_codes/.test(s)) {
            const code = api.args[0]
            for (const [k, r] of rows) if (k === code || r.created_at < code) rows.delete(k)
            return { meta: { changes: 1 } }
          }
          return { meta: { changes: 1 } }
        },
        async first() {
          const r = rows.get(api.args[0])
          return r ? { ...r } : null
        },
      }
      return api
    },
  }
}

console.log(failures === 0 ? '\nAll v25 hardening checks passed.' : `\n${failures} v25 hardening check(s) failed.`)
process.exit(failures === 0 ? 0 : 1)
