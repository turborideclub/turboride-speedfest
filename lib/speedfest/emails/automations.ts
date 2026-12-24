import "server-only"
import { createHash } from "node:crypto"
import { pool } from "@/lib/db"
import { fmtEventDate } from "../admin/format"
import { bonusLines, plural, type BookedBonuses } from "../bonuses"
import { CARS, CITIES, carNames, getCity, inr } from "../catalog"
import { getConfig } from "../config"
import { MEMBERS_URL } from "../urls"
import { SEAT_TAKEN_SQL } from "../seats"
import { getTemplate, queueEmails, renderTemplate, sendQueuedSoon, type OutboxItem } from "./send"
import { eventDayNote, perkLines, type BulkAudience, type TemplateId, type Vars } from "./templates"

/** A paid booking, with what the email placeholders need. */
export type RegInfo = {
  id: string
  cityId: string
  cityName: string
  buyerName: string
  buyerEmail: string
  isGift: boolean
  recipientName: string | null
  recipientEmail: string | null
  notifyRecipient: boolean
  carIds: string[]
  total: number
  preReg: number
  /** Second payment, when the city fills. */
  balance: number
  balancePaid: boolean
  eventDay: number
  eventDayPaid: boolean
  discountPercent: number
  gameCodeCount: number
  bonuses: BookedBonuses
  paidAt: Date | null
  refundAmount: number | null
}

type RegRow = {
  id: string
  city_slug: string
  buyer_name: string
  buyer_email: string
  is_gift: boolean
  recipient_name: string | null
  recipient_email: string | null
  notify_recipient: boolean
  total_amount: number
  prereg_amount: number
  balance_amount: number
  balance_paid_at: Date | null
  paid_at: Date | null
  refund_amount: number | null
  cars: string[]
  price_per_car: number
  discount_per_car: number
  event_day_amount: number
  event_day_paid_at: Date | null
  game_code_count: number | null
  laps_per_car: number
  has_bonuses: boolean
  combo_percent: number
  combo_discount: number
  reel_ids: string[] | null
  passenger_cars: string[] | null
}

/** Bookings matching a WHERE clause on sf_registrations r, with their paid cars. */
export async function loadRegInfos(where: string, params: unknown[]): Promise<RegInfo[]> {
  const r = await pool.query<RegRow>(
    `SELECT r.id, r.city_slug, r.buyer_name, r.buyer_email, r.is_gift, r.recipient_name, r.recipient_email, r.notify_recipient,
            r.total_amount, r.prereg_amount, r.balance_amount, r.balance_paid_at, r.paid_at, r.refund_amount,
            r.price_per_car, r.discount_per_car, r.event_day_amount, r.event_day_paid_at, r.game_code_count, r.laps_per_car,
            r.has_bonuses, r.combo_percent, r.combo_discount, r.reel_ids, r.passenger_cars,
            array(SELECT e.car_slug FROM sf_entries e
                   WHERE e.registration_id = r.id AND e.status IN ('prereg_paid', 'confirmed', 'cancelled')
                     AND (r.status = 'refunded' OR e.status <> 'cancelled')
                   ORDER BY e.id) AS cars
       FROM sf_registrations r WHERE ${where} ORDER BY r.paid_at NULLS LAST, r.id`,
    params,
  )
  return r.rows.map((x) => ({
    id: x.id,
    cityId: x.city_slug,
    cityName: getCity(x.city_slug)?.name ?? x.city_slug,
    buyerName: x.buyer_name,
    buyerEmail: x.buyer_email,
    isGift: x.is_gift,
    recipientName: x.recipient_name,
    recipientEmail: x.recipient_email,
    notifyRecipient: x.notify_recipient,
    carIds: x.cars ?? [],
    total: x.total_amount,
    preReg: x.prereg_amount,
    balance: x.balance_amount,
    balancePaid: Boolean(x.balance_paid_at),
    eventDay: x.event_day_amount,
    eventDayPaid: Boolean(x.event_day_paid_at),
    discountPercent: x.price_per_car > 0 ? Math.round((x.discount_per_car / x.price_per_car) * 100) : 0,
    gameCodeCount: x.game_code_count ?? (x.cars ?? []).length,
    bonuses: {
      laps: x.laps_per_car,
      hasBonuses: x.has_bonuses,
      comboPercent: x.combo_percent,
      comboDiscount: x.combo_discount,
      reelIds: x.reel_ids ?? [],
      passengerCars: x.passenger_cars ?? [],
    },
    paidAt: x.paid_at,
    refundAmount: x.refund_amount,
  }))
}

export async function loadRegInfo(id: string): Promise<RegInfo | null> {
  return (await loadRegInfos(`r.id = $1`, [id]))[0] ?? null
}

export function membersLink(regId: string): string {
  return `${MEMBERS_URL}?b=${encodeURIComponent(regId)}`
}

/** The placeholders every booking email can use. */
export function regVars(r: RegInfo): Vars {
  return {
    first_name: r.buyerName.split(" ")[0],
    buyer_name: r.buyerName,
    recipient_first_name: (r.recipientName ?? "").split(" ")[0],
    city: r.cityName,
    cars: carNames(r.carIds),
    paid_amount: inr(r.preReg),
    balance_amount: inr(r.balance),
    event_day_amount: inr(r.eventDayPaid ? 0 : r.eventDay),
    event_day_note: eventDayNote(r.eventDay, r.eventDayPaid),
    laps: String(r.bonuses.laps),
    perks: perkLines(r.discountPercent, bonusLines(r.bonuses)),
    game_codes: plural(r.gameCodeCount, "voucher code"),
    total_amount: inr(r.total),
    members_link: membersLink(r.id),
    pay_link: `${membersLink(r.id)}#booking`,
    refund_amount: inr(r.refundAmount ?? 0),
  }
}

/** Entries left in a city, counted the way the site shows them. */
export async function entriesLeft(cityId: string): Promise<number> {
  const cfg = await getConfig()
  const r = await pool.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM sf_entries e JOIN sf_registrations r ON r.id = e.registration_id
      WHERE e.city_slug = $1 AND ${SEAT_TAKEN_SQL}`,
    [cityId],
  )
  return Math.max(0, cfg.entriesPerCar * CARS.length - (r.rows[0]?.n ?? 0))
}

const listFmt = new Intl.ListFormat("en", { style: "long", type: "conjunction" })
export function eventDates(dates: string[]): string {
  return listFmt.format(dates.map(fmtEventDate))
}

function itemsFor(templateId: TemplateId, t: { subject: string; body: string }, regs: RegInfo[], key: (r: RegInfo) => string, extra?: (r: RegInfo) => Vars): OutboxItem[] {
  return regs.map((r) => ({
    key: key(r),
    to: r.buyerEmail,
    templateId,
    regId: r.id,
    ...renderTemplate(t, { ...regVars(r), ...(extra?.(r) ?? {}) }),
  }))
}

/**
 * After a payment adds entries in a city: once its paid entries reach the full count, mark the
 * city as filled (once) and email every driver there who still owes the second payment.
 * Drivers who already got it are skipped. Returns how many emails were queued.
 */
export async function checkCityFull(cityId: string): Promise<number> {
  if (!getCity(cityId)) return 0
  const cfg = await getConfig()
  const need = cfg.entriesPerCar * CARS.length
  const paid = await pool.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM sf_entries e JOIN sf_registrations r ON r.id = e.registration_id
      WHERE e.city_slug = $1 AND r.status = 'paid' AND e.status IN ('prereg_paid', 'confirmed')`,
    [cityId],
  )
  const cur = await pool.query<{ filled_at: Date | null }>(`SELECT filled_at FROM sf_cities WHERE slug = $1`, [cityId])
  let filled = Boolean(cur.rows[0]?.filled_at)
  if (!filled && (paid.rows[0]?.n ?? 0) >= need) {
    await pool.query(
      `INSERT INTO sf_cities (slug, filled_at) VALUES ($1, now())
       ON CONFLICT (slug) DO UPDATE SET filled_at = coalesce(sf_cities.filled_at, now()), updated_at = now()`,
      [cityId],
    )
    filled = true
    console.log("[speedfest] city filled:", cityId)
  }
  if (!filled) return 0
  const t = await getTemplate("city-full")
  if (!t.enabled) return 0
  const regs = await loadRegInfos(
    `r.city_slug = $1 AND r.status = 'paid' AND r.balance_paid_at IS NULL AND r.balance_amount > 0
     AND NOT EXISTS (SELECT 1 FROM sf_email_outbox o WHERE o.dedupe_key = 'city-full:' || r.id)`,
    [cityId],
  )
  const n = await queueEmails(itemsFor("city-full", t, regs, (r) => `city-full:${r.id}`))
  if (n) sendQueuedSoon()
  return n
}

type CityRow = { slug: string; dates: string[]; venue: string | null; filled_at: Date | null; announced_at: Date | null }

async function cityRows(): Promise<CityRow[]> {
  const r = await pool.query<CityRow>(
    `SELECT slug, coalesce(array(SELECT to_char(d, 'YYYY-MM-DD') FROM unnest(event_dates) d ORDER BY d), '{}') AS dates,
            venue, filled_at, announced_at
       FROM sf_cities`,
  )
  return r.rows
}

export type AnnounceResult = { ok: true; message: string } | { ok: false; error: string }

/**
 * "Venue and date announced": emails every driver with a paid booking in the city. The same
 * venue and dates go to each driver once; if they change, announcing again sends the update.
 */
export async function announceCity(cityId: string): Promise<AnnounceResult> {
  const city = getCity(cityId)
  if (!city) return { ok: false, error: "Choose a city." }
  const row = (await cityRows()).find((c) => c.slug === cityId)
  const dates = row?.dates ?? []
  const venue = (row?.venue ?? "").trim()
  if (!dates.length || !venue) {
    return { ok: false, error: `Add the event dates and the venue for ${city.name}, and save, before you announce.` }
  }
  const t = await getTemplate("event-details")
  if (!t.enabled) return { ok: false, error: `The "Venue and date announced" email is turned off in Email automation.` }
  const version = createHash("sha256").update(`${dates.join(",")}|${venue}`).digest("hex").slice(0, 12)
  const regs = await loadRegInfos(`r.city_slug = $1 AND r.status = 'paid'`, [cityId])
  const n = await queueEmails(
    itemsFor("event-details", t, regs, (r) => `event-details:${r.id}:${version}`, () => ({ event_date: eventDates(dates), venue })),
  )
  await pool.query(`UPDATE sf_cities SET announced_at = now(), updated_at = now() WHERE slug = $1`, [cityId])
  if (n) sendQueuedSoon()
  if (!regs.length) return { ok: true, message: `Announced. There are no drivers in ${city.name} yet, so no emails went out.` }
  const skipped = regs.length - n
  return {
    ok: true,
    message: `Announced to ${n} driver${n === 1 ? "" : "s"} in ${city.name}.${skipped ? ` ${skipped} already had these details.` : ""} The emails are going out now.`,
  }
}

function todayIst(): string {
  return new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10)
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
}

/**
 * Daily (9 am India time): the second payment reminder, some days after a city fills, and the
 * event reminder, some days before each driver's drive. Each goes to a driver once.
 */
export async function queueDailyReminders(): Promise<{ secondReminders: number; eventReminders: number }> {
  const cities = await cityRows()
  let secondReminders = 0
  let eventReminders = 0

  const second = await getTemplate("second-reminder")
  if (second.enabled) {
    const days = second.delayDays ?? 3
    const due = cities.filter((c) => c.filled_at && Date.now() - new Date(c.filled_at).getTime() >= days * 86_400_000).map((c) => c.slug)
    if (due.length) {
      const regs = await loadRegInfos(
        `r.city_slug = ANY($1::text[]) AND r.status = 'paid' AND r.balance_paid_at IS NULL AND r.balance_amount > 0
         AND r.paid_at <= now() - make_interval(days => $2)
         AND NOT EXISTS (SELECT 1 FROM sf_email_outbox o WHERE o.dedupe_key = 'second-reminder:' || r.id)`,
        [due, days],
      )
      secondReminders = await queueEmails(itemsFor("second-reminder", second, regs, (r) => `second-reminder:${r.id}`))
    }
  }

  const reminder = await getTemplate("event-reminder")
  if (reminder.enabled) {
    const days = reminder.delayDays ?? 3
    const today = todayIst()
    const announced = cities.filter((c) => c.announced_at && (c.venue ?? "").trim() && c.dates.some((d) => d >= today))
    if (announced.length) {
      const regs = await loadRegInfos(`r.city_slug = ANY($1::text[]) AND r.status = 'paid'`, [announced.map((c) => c.slug)])
      const drives = await pool.query<{ registration_id: string; d: string }>(
        `SELECT registration_id, to_char(min(event_date), 'YYYY-MM-DD') AS d FROM sf_drive_bookings
          WHERE registration_id = ANY($1::text[]) AND event_date >= $2::date GROUP BY registration_id`,
        [regs.map((r) => r.id), today],
      )
      const driveOf = new Map(drives.rows.map((x) => [x.registration_id, x.d]))
      const items: OutboxItem[] = []
      for (const r of regs) {
        const city = announced.find((c) => c.slug === r.cityId)!
        const target = driveOf.get(r.id) ?? city.dates.find((d) => d >= today)
        if (!target) continue
        const until = daysBetween(today, target)
        if (until < 0 || until > days) continue
        items.push(
          ...itemsFor("event-reminder", reminder, [r], () => `event-reminder:${r.id}:${target}`, () => ({
            event_date: fmtEventDate(target),
            venue: (city.venue ?? "").trim(),
          })),
        )
      }
      eventReminders = await queueEmails(items)
    }
  }
  return { secondReminders, eventReminders }
}

// ---- Bulk email ----

const AUDIENCE_SQL: Record<BulkAudience, string> = {
  all: `r.status = 'paid'`,
  unpaid: `r.status = 'paid' AND r.balance_paid_at IS NULL`,
  paid: `r.status = 'paid' AND r.balance_paid_at IS NOT NULL`,
}

/** Members (paid bookings) per audience and city. */
export async function bulkAudienceCounts(): Promise<Record<BulkAudience, Record<string, number>>> {
  const r = await pool.query<{ city_slug: string; all_n: number; unpaid_n: number; paid_n: number }>(
    `SELECT city_slug, count(*)::int AS all_n,
            count(*) FILTER (WHERE balance_paid_at IS NULL)::int AS unpaid_n,
            count(*) FILTER (WHERE balance_paid_at IS NOT NULL)::int AS paid_n
       FROM sf_registrations WHERE status = 'paid' GROUP BY city_slug`,
  )
  const out = { all: {}, unpaid: {}, paid: {} } as Record<BulkAudience, Record<string, number>>
  for (const c of CITIES) {
    const row = r.rows.find((x) => x.city_slug === c.id)
    out.all[c.id] = row?.all_n ?? 0
    out.unpaid[c.id] = row?.unpaid_n ?? 0
    out.paid[c.id] = row?.paid_n ?? 0
  }
  return out
}

export async function bulkRecipients(audience: BulkAudience, cities: string[]): Promise<RegInfo[]> {
  return loadRegInfos(`${AUDIENCE_SQL[audience]} AND r.city_slug = ANY($1::text[])`, [cities])
}
