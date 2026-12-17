// Creates the Speedfest admin login, or sets a new password for it.
// Usage: DATABASE_URL=... node scripts/create-admin.mjs <email> ["Name"] [--reset]
// The password is generated and printed once. Change it after the first log-in.
import { randomBytes, scryptSync } from "node:crypto"
import pg from "pg"

const [email, nameArg] = process.argv.slice(2).filter((a) => !a.startsWith("--"))
const reset = process.argv.includes("--reset")
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !process.env.DATABASE_URL) {
  console.error('Usage: DATABASE_URL=... node scripts/create-admin.mjs <email> ["Name"] [--reset]')
  process.exit(1)
}
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"
const password = Array.from(randomBytes(14), (b) => ALPHABET[b % ALPHABET.length]).join("")
const salt = randomBytes(16)
const hash = `${salt.toString("hex")}:${scryptSync(password, salt, 64).toString("hex")}`

const url = process.env.DATABASE_URL.replace(/([?&])sslmode=[^&]*(&|$)/, "$1").replace(/[?&]$/, "")
const local = /@(localhost|127\.0\.0\.1)(:\d+)?\//.test(process.env.DATABASE_URL)
const client = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false } })
await client.connect()
try {
  const existing = await client.query("SELECT id, email FROM sf_admins ORDER BY id")
  const mine = existing.rows.find((r) => r.email.toLowerCase() === email.toLowerCase())
  if (mine) {
    if (!reset) throw new Error(`${email} already exists. Add --reset to give it a new password.`)
    await client.query(
      "UPDATE sf_admins SET password_hash = $2, failed_logins = 0, locked_until = NULL, updated_at = now() WHERE id = $1",
      [mine.id, hash],
    )
    await client.query("DELETE FROM sf_admin_sessions WHERE admin_id = $1", [mine.id])
    console.log(`New password for ${email}: ${password}`)
  } else {
    if (existing.rows.length) throw new Error(`An admin already exists (${existing.rows[0].email}). Speedfest uses one admin login.`)
    await client.query("INSERT INTO sf_admins (email, name, password_hash) VALUES ($1, $2, $3)", [
      email.toLowerCase(),
      nameArg || "Turboride Admin",
      hash,
    ])
    console.log(`Created ${email}. Password: ${password}`)
  }
} catch (err) {
  console.error(err.message)
  process.exitCode = 1
} finally {
  await client.end()
}
