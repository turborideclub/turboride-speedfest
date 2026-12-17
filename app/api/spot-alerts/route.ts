import { NextResponse } from "next/server"
import { pool } from "@/lib/db"
import { CARS, getCity } from "@/lib/speedfest/catalog"
import { getConfig } from "@/lib/speedfest/config"
import { getSeatCountsSafe } from "@/lib/speedfest/seats"
import type { SpotAlert } from "@/lib/speedfest/spot-alert"

export const dynamic = "force-dynamic"


/**
 * Real sign-ups from the last 7 days for the "just picked" alert. First names only; nothing
 * is shown when the switch is off, bookings are paused, or nobody signed up recently.
 */
export async function GET() {
  const headers = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" }
  try {
    const cfg = await getConfig()
    if (!cfg.spotAlertsEnabled || cfg.bookingsPaused) return NextResponse.json({ alerts: [] }, { headers })
    const [res, seats] = await Promise.all([
      pool.query<{ id: number; buyer_name: string; city_slug: string; car_slug: string; recent: boolean }>(
        `SELECT e.id, r.buyer_name, e.city_slug, e.car_slug, r.paid_at > now() - interval '24 hours' AS recent
           FROM sf_entries e JOIN sf_registrations r ON r.id = e.registration_id
          WHERE e.status IN ('prereg_paid', 'confirmed') AND r.paid_at > now() - interval '7 days'
          ORDER BY r.paid_at DESC LIMIT 30`,
      ),
      getSeatCountsSafe(),
    ])
    const capacity = cfg.entriesPerCar + cfg.bufferPerCar
    const alerts: SpotAlert[] = []
    const seen = new Set<string>()
    for (const r of res.rows) {
      // One alert per sign-up, even when they picked several cars.
      const who = `${r.buyer_name}|${r.city_slug}`
      if (seen.has(who)) continue
      const city = getCity(r.city_slug)
      const car = CARS.find((c) => c.id === r.car_slug)
      const first = (r.buyer_name ?? "").trim().split(/\s+/)[0] ?? ""
      if (!city || !car || first.length < 2) continue
      const left = Math.max(0, Math.min(cfg.entriesPerCar, capacity - (seats[city.id]?.perCar[car.id] ?? 0)))
      if (left < 1) continue
      seen.add(who)
      alerts.push({
        id: String(r.id),
        firstName: first.charAt(0).toUpperCase() + first.slice(1, 20),
        carName: car.name,
        cityName: city.name,
        entriesLeft: left,
        entriesPerCar: cfg.entriesPerCar,
        recent: r.recent,
      })
    }
    return NextResponse.json({ alerts }, { headers })
  } catch (err) {
    console.error("[speedfest] spot alerts failed:", (err as Error).message)
    return NextResponse.json({ alerts: [] }, { headers })
  }
}
