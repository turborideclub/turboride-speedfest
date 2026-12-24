import "server-only"
import { pool } from "@/lib/db"
import { CARS, CITIES } from "./catalog"

/**
 * Event-wide settings. Defaults match the client's prototype; any key stored in
 * sf_settings overrides its default (the admin settings page writes these later).
 */
export type SpeedfestConfig = {
  /** Master switch: stops new pre-registrations everywhere. */
  bookingsPaused: boolean
  /** Buyers can pre-register a drive for someone else. */
  giftingEnabled: boolean
  /** Visitors see a small alert when someone picks a car (real recent sign-ups only). */
  spotAlertsEnabled: boolean
  /** Entries per car in each city (5 cars × 50 = 250 per city). */
  entriesPerCar: number
  /** Extra entries a sold-out car still accepts, to cover refunds. */
  bufferPerCar: number
  /** The most drivers who can confirm a car with the second payment, per city. */
  paidSeatsPerCar: number
  /** Refund window if a city does not fill in time. */
  daysToFill: number
  /** List price per car, including GST (rupees). */
  pricePerCar: number
  /** Early Bird Discount, in percent. 0 turns it off. */
  discountPercent: number
  /** Paid today per car to pre-register (rupees, incl. GST). */
  preRegPerCar: number
  /** Second payment, due when the city fills: percent of the discounted total. The rest is due on event day. */
  secondPercent: number
  /** Supercar Combo Discount: extra percent off all 5 cars with the timed coupon. 0 turns it off. */
  comboDiscountPercent: number
  gstPercent: number
  /** Minutes a seat stays held while the buyer pays. */
  holdMinutes: number
}

export const DEFAULT_CONFIG: SpeedfestConfig = {
  bookingsPaused: false,
  giftingEnabled: true,
  spotAlertsEnabled: true,
  entriesPerCar: 50,
  bufferPerCar: 0,
  paidSeatsPerCar: 50,
  daysToFill: 90,
  pricePerCar: 25000,
  discountPercent: 20,
  preRegPerCar: 1000,
  secondPercent: 20,
  comboDiscountPercent: 25,
  gstPercent: 18,
  holdMinutes: 30,
}

export async function getConfig(): Promise<SpeedfestConfig> {
  try {
    const res = await pool.query<{ key: string; value: unknown }>(`SELECT key, value FROM sf_settings`)
    const cfg: SpeedfestConfig = { ...DEFAULT_CONFIG }
    for (const row of res.rows) {
      if (!(row.key in cfg)) continue
      const def = DEFAULT_CONFIG[row.key as keyof SpeedfestConfig]
      if (typeof def === "boolean" && typeof row.value === "boolean") {
        ;(cfg as Record<string, unknown>)[row.key] = row.value
      } else if (typeof def === "number" && typeof row.value === "number" && Number.isFinite(row.value) && row.value >= 0) {
        ;(cfg as Record<string, unknown>)[row.key] = row.value
      }
    }
    return cfg
  } catch (err) {
    console.error("[speedfest] getConfig failed, using defaults:", (err as Error).message)
    return { ...DEFAULT_CONFIG }
  }
}

export type CityState = { preregOpen: boolean; secondOpen: boolean; pausedCars: string[] }

/** Open/paused state per city. Cities without a row are fully open. */
export async function getCityStates(): Promise<Record<string, CityState>> {
  const out: Record<string, CityState> = Object.fromEntries(
    CITIES.map((c) => [c.id, { preregOpen: true, secondOpen: true, pausedCars: [] as string[] }]),
  )
  try {
    const res = await pool.query<{ slug: string; prereg_open: boolean; second_open: boolean; paused_cars: string[] }>(
      `SELECT slug, prereg_open, second_open, paused_cars FROM sf_cities`,
    )
    for (const r of res.rows) {
      if (!out[r.slug]) continue
      out[r.slug] = {
        preregOpen: r.prereg_open,
        secondOpen: r.second_open,
        pausedCars: (r.paused_cars ?? []).filter((id) => CARS.some((c) => c.id === id)),
      }
    }
  } catch (err) {
    console.error("[speedfest] getCityStates failed, treating all as open:", (err as Error).message)
  }
  return out
}

export { quote, type Quote, type PriceConfig } from "./pricing"
