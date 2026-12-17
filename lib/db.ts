import { Pool } from "pg"

const globalForDb = globalThis as unknown as { pool?: Pool }

function createPool(): Pool {
  const url = process.env.DATABASE_URL
  if (!url) {
    return new Pool()
  }
  const cleanUrl = url.replace(/([?&])sslmode=[^&]*(&|$)/, "$1").replace(/[?&]$/, "")
  // A local database (development and tests) has no TLS; every hosted one does.
  const local = /@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url) || /[?&]sslmode=disable/.test(url)
  return new Pool({
    connectionString: cleanUrl,
    ssl: local ? false : { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  })
}

export const pool = globalForDb.pool ?? createPool()

globalForDb.pool = pool
