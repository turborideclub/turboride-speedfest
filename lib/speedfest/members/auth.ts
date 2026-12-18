import "server-only"
import { randomBytes, randomInt, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"
import { pool } from "@/lib/db"
import { sha256 } from "../admin/auth"
import { sendLoginCodeEmail, sendNoBookingEmail } from "../member-emails"
import { EMAIL_RE } from "../registrations"

export const MEMBER_COOKIE = "sf_member"
export const CODE_DIGITS = 6
const CODE_MINUTES = 10
const MAX_ATTEMPTS = 5
const RESEND_SECONDS = 60
const CODES_PER_HOUR = 5
const SESSION_DAYS = 30

function codeHash(email: string, code: string): string {
  return sha256(`${email}:${code}`)
}

export function normaliseEmail(raw: string): string {
  return (raw ?? "").trim().toLowerCase()
}

/** Emails with a booking that can use the members area (paid, or refunded so they can see it). */
async function hasBooking(email: string): Promise<boolean> {
  const r = await pool.query(
    `SELECT 1 FROM sf_registrations WHERE lower(buyer_email) = $1 AND status IN ('paid', 'refunded') LIMIT 1`,
    [email],
  )
  return (r.rowCount ?? 0) > 0
}

export type CodeRequestResult = { ok: true; email: string } | { ok: false; error: string }

/**
 * Emails a 6-digit login code. The answer on the site is the same whether or not the email
 * has a booking, so the form cannot be used to find out who registered; an email without a
 * booking gets a short note instead of a code.
 */
export async function requestLoginCode(raw: string): Promise<CodeRequestResult> {
  const email = normaliseEmail(raw)
  if (!EMAIL_RE.test(email) || email.length > 120) return { ok: false, error: "Enter a valid email address." }

  const recent = await pool.query<{ n: number; last: Date | null }>(
    `SELECT count(*)::int AS n, max(created_at) AS last FROM sf_member_codes
      WHERE lower(email) = $1 AND created_at > now() - interval '1 hour'`,
    [email],
  )
  const n = recent.rows[0]?.n ?? 0
  const last = recent.rows[0]?.last
  if (last && Date.now() - new Date(last).getTime() < RESEND_SECONDS * 1000) {
    return { ok: false, error: "We just sent a code. Wait a minute before asking for another one." }
  }
  if (n >= CODES_PER_HOUR) return { ok: false, error: "Too many codes asked for. Try again in an hour." }

  const code = String(randomInt(0, 10 ** CODE_DIGITS)).padStart(CODE_DIGITS, "0")
  const known = await hasBooking(email)
  // A row is stored either way, so the limits above also apply to emails without a booking.
  await pool.query(
    `INSERT INTO sf_member_codes (email, code_hash, expires_at) VALUES ($1, $2, now() + make_interval(mins => $3))`,
    [email, known ? codeHash(email, code) : `none:${randomBytes(16).toString("hex")}`, CODE_MINUTES],
  )
  // Housekeeping.
  await pool.query(`DELETE FROM sf_member_codes WHERE created_at < now() - interval '1 day'`).catch(() => {})

  if (known) {
    const sent = await sendLoginCodeEmail(email, code, CODE_MINUTES)
    if (!sent) return { ok: false, error: "We could not send the code right now. Please try again shortly." }
  } else {
    await sendNoBookingEmail(email).catch((err) => console.error("[speedfest] no-booking email failed:", err))
  }
  return { ok: true, email }
}

export type VerifyResult = { ok: true } | { ok: false; error: string }

/** Checks the latest code for the email. 5 wrong tries end the code. */
export async function verifyLoginCode(rawEmail: string, rawCode: string): Promise<VerifyResult> {
  const email = normaliseEmail(rawEmail)
  const code = (rawCode ?? "").replace(/\D/g, "")
  if (code.length !== CODE_DIGITS) return { ok: false, error: `Enter the ${CODE_DIGITS}-digit code from your email.` }

  const r = await pool.query<{ id: string; code_hash: string; attempts: number }>(
    `SELECT id, code_hash, attempts FROM sf_member_codes
      WHERE lower(email) = $1 AND used_at IS NULL AND expires_at > now()
      ORDER BY created_at DESC LIMIT 1`,
    [email],
  )
  const row = r.rows[0]
  const wrong: VerifyResult = { ok: false, error: "That code is not right. Check the latest email from us, or ask for a new code." }
  if (!row) return { ok: false, error: "That code has expired. Ask for a new code." }
  if (row.attempts >= MAX_ATTEMPTS) return { ok: false, error: "Too many wrong tries. Ask for a new code." }

  const expected = Buffer.from(row.code_hash)
  const got = Buffer.from(codeHash(email, code))
  const match = expected.length === got.length && timingSafeEqual(expected, got)
  if (!match) {
    await pool.query(`UPDATE sf_member_codes SET attempts = attempts + 1 WHERE id = $1`, [row.id])
    return row.attempts + 1 >= MAX_ATTEMPTS ? { ok: false, error: "Too many wrong tries. Ask for a new code." } : wrong
  }
  // Single use: claim the code so a parallel request cannot use it again.
  const claim = await pool.query(`UPDATE sf_member_codes SET used_at = now() WHERE id = $1 AND used_at IS NULL RETURNING id`, [row.id])
  if (!claim.rowCount) return wrong
  await pool.query(`UPDATE sf_member_codes SET used_at = now() WHERE lower(email) = $1 AND used_at IS NULL`, [email])

  const token = randomBytes(32).toString("base64url")
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000)
  await pool.query(`INSERT INTO sf_member_sessions (token_hash, email, expires_at) VALUES ($1, $2, $3)`, [sha256(token), email, expires])
  await pool.query(`DELETE FROM sf_member_sessions WHERE expires_at < now()`).catch(() => {})
  const jar = await cookies()
  jar.set(MEMBER_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  })
  return { ok: true }
}

/** The signed-in member's email, or null. */
export async function getMemberEmail(): Promise<string | null> {
  const jar = await cookies()
  const token = jar.get(MEMBER_COOKIE)?.value
  if (!token) return null
  try {
    const r = await pool.query<{ email: string }>(
      `SELECT email FROM sf_member_sessions WHERE token_hash = $1 AND expires_at > now()`,
      [sha256(token)],
    )
    return r.rows[0]?.email ?? null
  } catch (err) {
    console.error("[speedfest] member session check failed:", (err as Error).message)
    return null
  }
}

export async function logoutMember(): Promise<void> {
  const jar = await cookies()
  const token = jar.get(MEMBER_COOKIE)?.value
  if (token) await pool.query(`DELETE FROM sf_member_sessions WHERE token_hash = $1`, [sha256(token)]).catch(() => {})
  jar.delete(MEMBER_COOKIE)
}
