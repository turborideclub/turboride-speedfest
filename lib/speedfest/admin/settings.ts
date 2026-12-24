import "server-only"
import { pool } from "@/lib/db"
import { CARS, CITIES, getCity, inr } from "../catalog"
import { COMBO_PACKAGES, quote } from "../pricing"
import { DEFAULT_CONFIG, type SpeedfestConfig } from "../config"
import { normaliseWorkingDay, validateWorkingDay, type WorkingDay } from "../schedule"
import { getSharedSettings } from "../site-settings"
import { MIN_PASSWORD, hashPassword, logAdmin, type Admin } from "./auth"

export type CityControl = { id: string; preregOpen: boolean; secondOpen: boolean; pausedCars: string[] }
export type CitySchedule = {
  id: string
  dates: string[]
  locationUrl: string
  showLocation: boolean
  venue: string
  announcedAt: string | null
  filledAt: string | null
}

export async function getCitySchedules(): Promise<Record<string, CitySchedule>> {
  const out: Record<string, CitySchedule> = Object.fromEntries(
    CITIES.map((c) => [c.id, { id: c.id, dates: [] as string[], locationUrl: "", showLocation: false, venue: "", announcedAt: null, filledAt: null }]),
  )
  try {
    const res = await pool.query<{
      slug: string
      dates: string[]
      location_url: string | null
      show_location: boolean
      venue: string | null
      announced_at: Date | null
      filled_at: Date | null
    }>(
      `SELECT slug, coalesce(array(SELECT to_char(d, 'YYYY-MM-DD') FROM unnest(event_dates) d ORDER BY d), '{}') AS dates,
              location_url, show_location, venue, announced_at, filled_at
         FROM sf_cities`,
    )
    for (const r of res.rows) {
      if (!out[r.slug]) continue
      out[r.slug] = {
        id: r.slug,
        dates: r.dates ?? [],
        locationUrl: r.location_url ?? "",
        showLocation: r.show_location,
        venue: r.venue ?? "",
        announcedAt: r.announced_at ? new Date(r.announced_at).toISOString() : null,
        filledAt: r.filled_at ? new Date(r.filled_at).toISOString() : null,
      }
    }
  } catch (err) {
    console.error("[speedfest] getCitySchedules failed:", (err as Error).message)
  }
  return out
}

export async function getWorkingDay(): Promise<WorkingDay> {
  try {
    const res = await pool.query<{ value: unknown }>(`SELECT value FROM sf_settings WHERE key = 'workingDay'`)
    return normaliseWorkingDay(res.rows[0]?.value)
  } catch {
    return normaliseWorkingDay(null)
  }
}

export type GatewayStatus = {
  provider: string
  live: boolean
  simulation: boolean
  keysSet: boolean
  keyIdHint: string
  emailSimulation: boolean
  smtpSet: boolean
}

/** Read-only: payments and email use the booking app's Razorpay and SMTP settings. */
export async function getGatewayStatus(): Promise<GatewayStatus> {
  const s = await getSharedSettings()
  return {
    provider: "Razorpay",
    live: s.razorpayMode === "live",
    simulation: s.paymentSimulation,
    keysSet: Boolean(s.razorpayKeyId && s.razorpayKeySecret),
    keyIdHint: s.razorpayKeyId ? `${s.razorpayKeyId.slice(0, 9)}…${s.razorpayKeyId.slice(-4)}` : "",
    emailSimulation: s.emailSimulation,
    smtpSet: Boolean(s.smtpHost && s.smtpUser && s.smtpPassword && s.smtpFromEmail),
  }
}

export type SaveResult = { ok: true; message: string } | { ok: false; error: string }

export type GlobalControlsInput = {
  bookingsPaused: boolean
  giftingEnabled: boolean
  spotAlertsEnabled: boolean
  entriesPerCar: number
  bufferPerCar: number
  paidSeatsPerCar: number
  daysToFill: number
  pricePerCar: number
  discountPercent: number
  preRegPerCar: number
  secondPercent: number
  comboDiscountPercent: number
  cities: CityControl[]
}

function intIn(v: unknown, min: number, max: number): number | null {
  const n = typeof v === "number" ? v : Number(v)
  return Number.isInteger(n) && n >= min && n <= max ? n : null
}

/** Saves the "Global controls" card: switches, entries, pricing and the city-by-city state. */
export async function saveGlobalControls(admin: Admin, input: GlobalControlsInput): Promise<SaveResult> {
  const entriesPerCar = intIn(input.entriesPerCar, 1, 1000)
  const bufferPerCar = intIn(input.bufferPerCar, 0, 100)
  const paidSeatsPerCar = intIn(input.paidSeatsPerCar, 1, 1000)
  const daysToFill = intIn(input.daysToFill, 1, 730)
  const pricePerCar = intIn(input.pricePerCar, 1, 10_000_000)
  const discountPercent = intIn(input.discountPercent, 0, 90)
  const preRegPerCar = intIn(input.preRegPerCar, 1, 10_000_000)
  const secondPercent = intIn(input.secondPercent, 1, 100)
  const comboDiscountPercent = intIn(input.comboDiscountPercent, 0, 90)
  if (entriesPerCar === null) return { ok: false, error: "Entries per car must be a whole number from 1 to 1,000." }
  if (bufferPerCar === null) return { ok: false, error: "Buffer entries must be a whole number from 0 to 100." }
  if (paidSeatsPerCar === null) return { ok: false, error: "Paid seats per car must be a whole number from 1 to 1,000." }
  if (daysToFill === null) return { ok: false, error: "Days to fill must be a whole number from 1 to 730." }
  if (pricePerCar === null) return { ok: false, error: "Enter the price per car in rupees." }
  if (discountPercent === null) return { ok: false, error: "The discount must be 0 to 90%." }
  if (preRegPerCar === null) return { ok: false, error: "Enter the pre-registration amount per car." }
  if (secondPercent === null) return { ok: false, error: "The second payment must be 1 to 100% of the price." }
  if (comboDiscountPercent === null) return { ok: false, error: "The Supercar Combo Discount must be 0 to 90%." }
  // The first two payments must fit in the price, for 1 car and for the cheapest all-cars package.
  const price = { pricePerCar, discountPercent, preRegPerCar, secondPercent, comboDiscountPercent }
  for (const q of [quote(1, price), ...COMBO_PACKAGES.map((p) => quote(CARS.length, price, { laps: p.laps, combo: true }))]) {
    if (q.carCount * preRegPerCar + Math.round((q.total * secondPercent) / 100) > q.total) {
      const what = q.carCount === 1 ? "1 car" : `all ${CARS.length} cars, ${q.laps} laps`
      return { ok: false, error: `The first and second payments add up to more than the price for ${what} (${inr(q.total)}). Lower one of them.` }
    }
  }

  const values: Partial<SpeedfestConfig> = {
    bookingsPaused: !!input.bookingsPaused,
    giftingEnabled: !!input.giftingEnabled,
    spotAlertsEnabled: !!input.spotAlertsEnabled,
    entriesPerCar,
    bufferPerCar,
    paidSeatsPerCar,
    daysToFill,
    pricePerCar,
    discountPercent,
    preRegPerCar,
    secondPercent,
    comboDiscountPercent,
  }

  const cityRows = CITIES.map((c) => {
    const given = input.cities?.find((x) => x.id === c.id)
    return {
      id: c.id,
      preregOpen: given ? !!given.preregOpen : true,
      secondOpen: given ? !!given.secondOpen : true,
      pausedCars: (given?.pausedCars ?? []).filter((id) => CARS.some((car) => car.id === id)),
    }
  })

  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    for (const [key, value] of Object.entries(values)) {
      if (!(key in DEFAULT_CONFIG)) continue
      await client.query(
        `INSERT INTO sf_settings (key, value, updated_at) VALUES ($1, $2::jsonb, now())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
        [key, JSON.stringify(value)],
      )
    }
    for (const c of cityRows) {
      await client.query(
        `INSERT INTO sf_cities (slug, prereg_open, second_open, paused_cars, updated_at) VALUES ($1, $2, $3, $4, now())
         ON CONFLICT (slug) DO UPDATE SET prereg_open = EXCLUDED.prereg_open, second_open = EXCLUDED.second_open,
           paused_cars = EXCLUDED.paused_cars, updated_at = now()`,
        [c.id, c.preregOpen, c.secondOpen, c.pausedCars],
      )
    }
    await client.query("COMMIT")
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("[speedfest] saveGlobalControls failed:", err)
    return { ok: false, error: "Could not save. Please try again." }
  } finally {
    client.release()
  }
  await logAdmin(admin.email, "settings_global", null, { ...values, cities: cityRows })
  return { ok: true, message: "Saved. The site uses the new settings now." }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export async function saveCitySchedule(
  admin: Admin,
  input: { city: string; dates: string[]; locationUrl: string; showLocation: boolean; venue: string },
): Promise<SaveResult> {
  const city = getCity(input.city)
  if (!city) return { ok: false, error: "Choose a city." }
  const dates = Array.from(new Set((input.dates ?? []).filter((d) => DATE_RE.test(d) && !Number.isNaN(Date.parse(d))))).sort()
  if (dates.length > 60) return { ok: false, error: "Up to 60 dates per city." }
  const url = (input.locationUrl ?? "").trim()
  if (url && !/^https:\/\/[^\s]+$/i.test(url)) return { ok: false, error: "Paste the full Google Maps link, starting with https://." }
  if (url.length > 500) return { ok: false, error: "That link is too long." }
  if (input.showLocation && !url) return { ok: false, error: "Add the Google Maps link before showing the location." }
  const venue = String(input.venue ?? "").trim().replace(/\s+/g, " ")
  if (venue.length > 160) return { ok: false, error: "Keep the venue under 160 characters." }
  try {
    await pool.query(
      `INSERT INTO sf_cities (slug, event_dates, location_url, show_location, venue, updated_at) VALUES ($1, $2::date[], $3, $4, $5, now())
       ON CONFLICT (slug) DO UPDATE SET event_dates = EXCLUDED.event_dates, location_url = EXCLUDED.location_url,
         show_location = EXCLUDED.show_location, venue = EXCLUDED.venue, updated_at = now()`,
      [city.id, dates, url || null, !!input.showLocation, venue || null],
    )
  } catch (err) {
    console.error("[speedfest] saveCitySchedule failed:", err)
    return { ok: false, error: "Could not save. Please try again." }
  }
  await logAdmin(admin.email, "settings_schedule", null, { city: city.id, dates, url, show: !!input.showLocation, venue })
  return { ok: true, message: `Saved the schedule for ${city.name}.` }
}

export async function saveWorkingDay(admin: Admin, input: WorkingDay): Promise<SaveResult> {
  const d: WorkingDay = {
    dayStart: String(input.dayStart ?? ""),
    dayEnd: String(input.dayEnd ?? ""),
    lunchStart: String(input.lunchStart ?? ""),
    lunchEnd: String(input.lunchEnd ?? ""),
    sessionMinutes: Number(input.sessionMinutes),
  }
  const err = validateWorkingDay(d)
  if (err) return { ok: false, error: err }
  try {
    await pool.query(
      `INSERT INTO sf_settings (key, value, updated_at) VALUES ('workingDay', $1::jsonb, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [JSON.stringify(d)],
    )
  } catch (e) {
    console.error("[speedfest] saveWorkingDay failed:", e)
    return { ok: false, error: "Could not save. Please try again." }
  }
  await logAdmin(admin.email, "settings_working_day", null, d)
  return { ok: true, message: "Saved the working day." }
}

export async function saveProfile(
  admin: Admin,
  input: { name: string; email: string; mobile: string; notifyOnBooking: boolean; dailySummary: boolean; password: string; confirm: string },
): Promise<SaveResult> {
  const name = (input.name ?? "").trim().replace(/\s+/g, " ")
  const email = (input.email ?? "").trim().toLowerCase()
  const mobile = (input.mobile ?? "").replace(/\D/g, "").slice(-10)
  if (name.length < 2 || name.length > 80) return { ok: false, error: "Enter your name." }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, error: "Enter a valid email address." }
  if (mobile && !/^[6-9]\d{9}$/.test(mobile)) return { ok: false, error: "Enter a valid 10-digit mobile number, or leave it empty." }
  const password = input.password ?? ""
  if (password) {
    if (password.length < MIN_PASSWORD) return { ok: false, error: `The new password needs at least ${MIN_PASSWORD} characters.` }
    if (password !== input.confirm) return { ok: false, error: "The two passwords do not match." }
  }
  try {
    const clash = await pool.query(`SELECT 1 FROM sf_admins WHERE lower(email) = $1 AND id <> $2`, [email, admin.id])
    if (clash.rowCount) return { ok: false, error: "Another admin account uses that email." }
    await pool.query(
      `UPDATE sf_admins SET name = $2, email = $3, mobile = $4, notify_on_booking = $5, daily_summary = $6, updated_at = now()
        WHERE id = $1`,
      [admin.id, name, email, mobile || null, !!input.notifyOnBooking, !!input.dailySummary],
    )
    if (password) {
      await pool.query(`UPDATE sf_admins SET password_hash = $2, updated_at = now() WHERE id = $1`, [admin.id, await hashPassword(password)])
    }
  } catch (err) {
    console.error("[speedfest] saveProfile failed:", err)
    return { ok: false, error: "Could not save. Please try again." }
  }
  await logAdmin(admin.email, "profile", null, { name, email, passwordChanged: !!password })
  return { ok: true, message: password ? "Saved, including your new password." : "Saved." }
}
