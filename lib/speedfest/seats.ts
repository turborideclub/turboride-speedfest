import "server-only"
import type { PoolClient } from "pg"
import { pool } from "@/lib/db"
import { CARS, CITIES } from "./catalog"

/**
 * An entry takes a seat when it is paid, or while its payment is still open: a new sign-up
 * whose registration hold has not expired, or a car being added in the members area
 * (its own hold on the entry). Needs the entry as `e` and its registration as `r`.
 */
export const SEAT_TAKEN_SQL = `(
  e.status IN ('prereg_paid', 'confirmed')
  OR (e.status = 'held' AND r.status = 'pending' AND r.hold_expires_at > now())
  OR (e.status = 'held' AND e.hold_expires_at > now())
)`

export type CitySeats = { filled: number; perCar: Record<string, number> }

function emptySeats(): Record<string, CitySeats> {
  return Object.fromEntries(
    CITIES.map((c) => [c.id, { filled: 0, perCar: Object.fromEntries(CARS.map((car) => [car.id, 0])) }]),
  )
}

/** Seats taken per city and per car. */
export async function getSeatCounts(db: Pick<PoolClient, "query"> = pool): Promise<Record<string, CitySeats>> {
  const out = emptySeats()
  const res = await db.query<{ city_slug: string; car_slug: string; n: number }>(
    `SELECT e.city_slug, e.car_slug, count(*)::int AS n
       FROM sf_entries e
       JOIN sf_registrations r ON r.id = e.registration_id
      WHERE ${SEAT_TAKEN_SQL}
      GROUP BY e.city_slug, e.car_slug`,
  )
  for (const row of res.rows) {
    const city = out[row.city_slug]
    if (!city || !(row.car_slug in city.perCar)) continue
    city.perCar[row.car_slug] = row.n
    city.filled += row.n
  }
  return out
}

/** Same as getSeatCounts, but never throws (public pages keep rendering if the DB blips). */
export async function getSeatCountsSafe(): Promise<Record<string, CitySeats>> {
  try {
    return await getSeatCounts()
  } catch (err) {
    console.error("[speedfest] getSeatCounts failed:", (err as Error).message)
    return emptySeats()
  }
}

/** Cities ordered by entries filled (the city race), ties kept in catalogue order. */
export function rankCities(seats: Record<string, CitySeats>) {
  return CITIES.map((c, i) => ({ city: c, filled: seats[c.id]?.filled ?? 0, i }))
    .sort((a, b) => b.filled - a.filled || a.i - b.i)
    .map(({ city, filled }) => ({ city, filled }))
}
