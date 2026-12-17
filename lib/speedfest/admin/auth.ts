import "server-only"
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto"
import { promisify } from "node:util"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { pool } from "@/lib/db"

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, keylen: number) => Promise<Buffer>

export const ADMIN_COOKIE = "sf_admin"
const SESSION_DAYS = 7
const MAX_FAILED = 5
const LOCK_MINUTES = 15
export const MIN_PASSWORD = 8

export type Admin = {
  id: number
  email: string
  name: string
  mobile: string | null
  notifyOnBooking: boolean
  dailySummary: boolean
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const hash = await scrypt(password, salt, 64)
  return `${salt.toString("hex")}:${hash.toString("hex")}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex, hashHex] = stored.split(":")
  if (!saltHex || !hashHex) return false
  const expected = Buffer.from(hashHex, "hex")
  const got = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length)
  return got.length === expected.length && timingSafeEqual(got, expected)
}

export function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex")
}

type AdminRow = {
  id: number
  email: string
  name: string
  mobile: string | null
  notify_on_booking: boolean
  daily_summary: boolean
}

function toAdmin(r: AdminRow): Admin {
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    mobile: r.mobile,
    notifyOnBooking: r.notify_on_booking,
    dailySummary: r.daily_summary,
  }
}

async function startSession(adminId: number) {
  const token = randomBytes(32).toString("base64url")
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000)
  await pool.query(`INSERT INTO sf_admin_sessions (token_hash, admin_id, expires_at) VALUES ($1, $2, $3)`, [
    sha256(token),
    adminId,
    expires,
  ])
  // Housekeeping: drop expired sessions.
  await pool.query(`DELETE FROM sf_admin_sessions WHERE expires_at < now()`).catch(() => {})
  const jar = await cookies()
  jar.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  })
}

export type LoginResult = { ok: true } | { ok: false; error: string }

/** Email + password check with a lock after 5 wrong passwords in a row (15 minutes). */
export async function login(emailRaw: string, password: string): Promise<LoginResult> {
  const email = emailRaw.trim().toLowerCase()
  const generic: LoginResult = { ok: false, error: "That email and password do not match an admin account." }
  const res = await pool.query<{ id: number; password_hash: string; locked_until: Date | null }>(
    `SELECT id, password_hash, locked_until FROM sf_admins WHERE lower(email) = $1`,
    [email],
  )
  const row = res.rows[0]
  if (!row) {
    // Spend about the same time as a real check.
    await verifyPassword(password, `${"0".repeat(32)}:${"0".repeat(128)}`)
    return generic
  }
  if (row.locked_until && row.locked_until > new Date()) {
    return { ok: false, error: `Too many wrong passwords. Try again in ${LOCK_MINUTES} minutes, or reset your password.` }
  }
  if (!(await verifyPassword(password, row.password_hash))) {
    await pool.query(
      `UPDATE sf_admins
          SET failed_logins = failed_logins + 1,
              locked_until = CASE WHEN failed_logins + 1 >= $2 THEN now() + make_interval(mins => $3) ELSE locked_until END,
              updated_at = now()
        WHERE id = $1`,
      [row.id, MAX_FAILED, LOCK_MINUTES],
    )
    return generic
  }
  await pool.query(
    `UPDATE sf_admins SET failed_logins = 0, locked_until = NULL, last_login_at = now(), updated_at = now() WHERE id = $1`,
    [row.id],
  )
  await startSession(row.id)
  return { ok: true }
}

export async function logout(): Promise<void> {
  const jar = await cookies()
  const token = jar.get(ADMIN_COOKIE)?.value
  if (token) await pool.query(`DELETE FROM sf_admin_sessions WHERE token_hash = $1`, [sha256(token)]).catch(() => {})
  jar.delete(ADMIN_COOKIE)
}

/** The signed-in admin, or null. */
export async function getAdmin(): Promise<Admin | null> {
  try {
    const token = (await cookies()).get(ADMIN_COOKIE)?.value
    if (!token) return null
    const res = await pool.query<AdminRow>(
      `SELECT a.id, a.email, a.name, a.mobile, a.notify_on_booking, a.daily_summary
         FROM sf_admin_sessions s JOIN sf_admins a ON a.id = s.admin_id
        WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [sha256(token)],
    )
    return res.rows[0] ? toAdmin(res.rows[0]) : null
  } catch (err) {
    console.error("[speedfest] getAdmin failed:", (err as Error).message)
    return null
  }
}

/** For admin pages: the admin, or a redirect to the log-in page. */
export async function requireAdmin(nextPath = "/admin"): Promise<Admin> {
  const admin = await getAdmin()
  if (!admin) {
    const safe = /^\/admin(\/[a-z0-9-]+)*(\?[^#]*)?$/.test(nextPath) ? nextPath : "/admin"
    redirect(`/admin/login?next=${encodeURIComponent(safe)}`)
  }
  return admin
}

/** For server actions: throws instead of redirecting, so the action fails closed. */
export async function requireAdminAction(): Promise<Admin> {
  const admin = await getAdmin()
  if (!admin) throw new Error("Not signed in")
  return admin
}

/** The admin profile used for alerts (no session needed). */
export async function getAlertAdmin(): Promise<Admin | null> {
  try {
    const res = await pool.query<AdminRow>(
      `SELECT id, email, name, mobile, notify_on_booking, daily_summary FROM sf_admins ORDER BY id LIMIT 1`,
    )
    return res.rows[0] ? toAdmin(res.rows[0]) : null
  } catch {
    // Table not created yet: alerts fall back to the booking app's alert address.
    return null
  }
}

/** Makes a one-hour reset token for this email, if it is an admin. Returns the raw token. */
export async function createResetToken(emailRaw: string): Promise<{ email: string; token: string } | null> {
  const email = emailRaw.trim().toLowerCase()
  const token = randomBytes(32).toString("base64url")
  const res = await pool.query<{ email: string }>(
    `UPDATE sf_admins SET reset_token_hash = $2, reset_expires_at = now() + interval '1 hour', updated_at = now()
      WHERE lower(email) = $1 RETURNING email`,
    [email, sha256(token)],
  )
  return res.rows[0] ? { email: res.rows[0].email, token } : null
}

export async function isResetTokenValid(token: string): Promise<boolean> {
  if (!token) return false
  const res = await pool.query(`SELECT 1 FROM sf_admins WHERE reset_token_hash = $1 AND reset_expires_at > now()`, [
    sha256(token),
  ])
  return (res.rowCount ?? 0) > 0
}

/** Sets a new password from a reset link. Signs out every session. */
export async function resetPassword(token: string, password: string): Promise<boolean> {
  const hash = await hashPassword(password)
  const res = await pool.query<{ id: number }>(
    `UPDATE sf_admins
        SET password_hash = $2, reset_token_hash = NULL, reset_expires_at = NULL,
            failed_logins = 0, locked_until = NULL, updated_at = now()
      WHERE reset_token_hash = $1 AND reset_expires_at > now()
      RETURNING id`,
    [sha256(token), hash],
  )
  const id = res.rows[0]?.id
  if (!id) return false
  await pool.query(`DELETE FROM sf_admin_sessions WHERE admin_id = $1`, [id])
  return true
}

export async function logAdmin(
  adminEmail: string,
  action: string,
  registrationId: string | null,
  detail?: Record<string, unknown>,
): Promise<void> {
  await pool
    .query(`INSERT INTO sf_admin_log (admin_email, action, registration_id, detail) VALUES ($1, $2, $3, $4)`, [
      adminEmail,
      action,
      registrationId,
      detail ? JSON.stringify(detail) : null,
    ])
    .catch((err) => console.error("[speedfest] admin log failed:", (err as Error).message))
}
