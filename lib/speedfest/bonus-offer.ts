import "server-only"
import { randomBytes } from "node:crypto"
import { cookies } from "next/headers"
import { pool } from "@/lib/db"
import { BONUS_MINUTES } from "./bonuses"

const COOKIE = "sf_bonus_day"

const istDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())

/**
 * Starts the 20-minute bonus offer, once a day in each browser. The start time is stored here
 * and the page only gets a token for it, so closing the page or changing its clock cannot
 * extend the offer. Returns null when this browser already had the offer today.
 */
export async function startBonusOffer(): Promise<{ token: string; msLeft: number } | null> {
  const jar = await cookies()
  const today = istDay()
  if (jar.get(COOKIE)?.value === today) return null
  const token = randomBytes(24).toString("base64url")
  await pool.query(`DELETE FROM sf_bonus_offers WHERE expires_at < now() - interval '2 days'`)
  await pool.query(`INSERT INTO sf_bonus_offers (token, expires_at) VALUES ($1, now() + make_interval(mins => $2))`, [token, BONUS_MINUTES])
  jar.set(COOKIE, today, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 86_400, path: "/" })
  return { token, msLeft: BONUS_MINUTES * 60_000 }
}

/** True while the offer runs. A few seconds of grace cover a payment started at the last moment. */
export async function bonusOfferIsOpen(token: string): Promise<boolean> {
  const r = await pool.query(`SELECT 1 FROM sf_bonus_offers WHERE token = $1 AND expires_at + interval '10 seconds' > now()`, [token])
  return Boolean(r.rowCount)
}
