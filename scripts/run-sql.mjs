// Runs one SQL file against DATABASE_URL, in a transaction.
// Usage: DATABASE_URL=... node scripts/run-sql.mjs scripts/002-speedfest-admin.sql
import { readFileSync } from "node:fs"
import pg from "pg"

const file = process.argv[2]
if (!file || !process.env.DATABASE_URL) {
  console.error("Usage: DATABASE_URL=... node scripts/run-sql.mjs <file.sql>")
  process.exit(1)
}
const url = process.env.DATABASE_URL.replace(/([?&])sslmode=[^&]*(&|$)/, "$1").replace(/[?&]$/, "")
const local = /@(localhost|127\.0\.0\.1)(:\d+)?\//.test(process.env.DATABASE_URL)
const client = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false } })
await client.connect()
try {
  await client.query("BEGIN")
  await client.query(readFileSync(file, "utf8"))
  await client.query("COMMIT")
  console.log(`Applied ${file}`)
} catch (err) {
  await client.query("ROLLBACK").catch(() => {})
  console.error(`Failed, nothing changed: ${err.message}`)
  process.exitCode = 1
} finally {
  await client.end()
}
