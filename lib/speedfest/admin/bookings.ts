import "server-only"
import { pool } from "@/lib/db"
import { CARS, CITIES, carNames, getCity, inr } from "../catalog"
import { getConfig, quote } from "../config"
import { sendEmail } from "../email"
import {
  cleanPhone,
  issueGameCodes,
  randomCode,
  sendConfirmationEmails,
  validPerson,
} from "../registrations"
import { SEAT_TAKEN_SQL } from "../seats"
import { logAdmin, type Admin } from "./auth"

/**
 * How a booking shows in the admin:
 * - prereg: first payment done, city not full yet
 * - balance_due: first payment done, city full, second payment not done
 * - confirmed: second payment done (seat confirmed)
 * - refunded
 * - unpaid: the buyer started but never paid (abandoned, failed or cancelled)
 */
export type BookingStatus = "prereg" | "balance_due" | "confirmed" | "refunded" | "unpaid"

export const STATUS_LABEL: Record<BookingStatus, string> = {
  prereg: "Pre-registered",
  balance_due: "Second payment not done",
  confirmed: "Seat confirmed",
  refunded: "Refunded",
  unpaid: "Payment not completed",
}

export type BookingFilters = {
  q?: string
  city?: string
  car?: string
  status?: BookingStatus | ""
  added?: "with" | ""
  page?: number
}

export const PAGE_SIZE = 20

/** Paid entries per city (holds are left out: they are not bookings yet). */
async function paidEntriesByCity(): Promise<Record<string, number>> {
  const res = await pool.query<{ city_slug: string; n: number }>(
    `SELECT city_slug, count(*)::int AS n FROM sf_entries WHERE status IN ('prereg_paid', 'confirmed') GROUP BY city_slug`,
  )
  const out: Record<string, number> = Object.fromEntries(CITIES.map((c) => [c.id, 0]))
  for (const r of res.rows) out[r.city_slug] = r.n
  return out
}

/** Cities that have filled all their entries, so the second payment is due there. */
export async function fullCities(): Promise<string[]> {
  const [cfg, filled] = await Promise.all([getConfig(), paidEntriesByCity()])
  const perCity = cfg.entriesPerCar * CARS.length
  return CITIES.filter((c) => (filled[c.id] ?? 0) >= perCity).map((c) => c.id)
}

const STATUS_SQL = `CASE
  WHEN r.status = 'refunded' THEN 'refunded'
  WHEN r.status <> 'paid' THEN 'unpaid'
  WHEN r.balance_paid_at IS NOT NULL THEN 'confirmed'
  WHEN r.city_slug = ANY($1::text[]) THEN 'balance_due'
  ELSE 'prereg'
END`

function buildWhere(f: BookingFilters, params: unknown[]): string {
  // $1 is always the list of full cities (used by the status filter); referencing it here
  // keeps every query's parameter count right even when no status filter is set.
  const where: string[] = ["$1::text[] IS NOT NULL"]
  const q = (f.q ?? "").trim()
  if (q) {
    params.push(`%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`)
    const p = `$${params.length}`
    const digits = q.replace(/\D/g, "")
    let phoneClause = ""
    if (digits.length >= 4) {
      params.push(`%${digits.slice(-10)}%`)
      phoneClause = ` OR r.buyer_phone LIKE $${params.length} OR coalesce(r.recipient_phone, '') LIKE $${params.length}`
    }
    where.push(
      `(r.id ILIKE ${p} OR r.buyer_name ILIKE ${p} OR r.buyer_email ILIKE ${p}
        OR coalesce(r.recipient_name, '') ILIKE ${p} OR coalesce(r.recipient_email, '') ILIKE ${p}
        OR EXISTS (SELECT 1 FROM sf_entries x WHERE x.registration_id = r.id AND x.game_code ILIKE ${p})${phoneClause})`,
    )
  }
  if (f.city && getCity(f.city)) {
    params.push(f.city)
    where.push(`r.city_slug = $${params.length}`)
  }
  if (f.car && CARS.some((c) => c.id === f.car)) {
    params.push(f.car)
    where.push(`EXISTS (SELECT 1 FROM sf_entries x WHERE x.registration_id = r.id AND x.car_slug = $${params.length})`)
  }
  if (f.status) {
    params.push(f.status)
    where.push(`(${STATUS_SQL}) = $${params.length}`)
  } else {
    // By default the list shows real bookings; abandoned payments only when asked for.
    where.push(`r.status IN ('paid', 'refunded')`)
  }
  if (f.added === "with") {
    where.push(`EXISTS (SELECT 1 FROM sf_entries x WHERE x.registration_id = r.id AND x.added_later)`)
  }
  return `WHERE ${where.join(" AND ")}`
}

export type BookingRow = {
  id: string
  buyerName: string
  buyerEmail: string
  buyerPhone: string
  cityId: string
  cityName: string
  carIds: string[]
  isGift: boolean
  recipientName: string | null
  paid: number
  total: number
  status: BookingStatus
  bookedOn: string
  addedByAdmin: boolean
  gameCodes: string[]
}

const LIST_SELECT = `
  SELECT r.id, r.buyer_name, r.buyer_email, r.buyer_phone, r.city_slug, r.is_gift, r.recipient_name,
         r.total_amount, coalesce(r.paid_at, r.created_at) AS booked_on, r.added_by_admin,
         (${STATUS_SQL}) AS view_status,
         coalesce((SELECT sum(p.amount_paid)::int FROM sf_payments p WHERE p.registration_id = r.id AND p.status = 'paid'), 0) AS paid,
         coalesce((SELECT array_agg(e.car_slug ORDER BY e.id) FROM sf_entries e WHERE e.registration_id = r.id
                     AND NOT (e.status = 'held' AND e.payment_id IS NOT NULL)), '{}') AS cars,
         coalesce((SELECT array_agg(e.game_code ORDER BY e.id) FROM sf_entries e WHERE e.registration_id = r.id AND e.game_code IS NOT NULL), '{}') AS codes
    FROM sf_registrations r`

type ListRow = {
  id: string
  buyer_name: string
  buyer_email: string
  buyer_phone: string
  city_slug: string
  is_gift: boolean
  recipient_name: string | null
  total_amount: number
  booked_on: Date
  added_by_admin: boolean
  view_status: BookingStatus
  paid: number
  cars: string[]
  codes: string[]
}

function toRow(r: ListRow): BookingRow {
  return {
    id: r.id,
    buyerName: r.buyer_name,
    buyerEmail: r.buyer_email,
    buyerPhone: r.buyer_phone,
    cityId: r.city_slug,
    cityName: getCity(r.city_slug)?.name ?? r.city_slug,
    carIds: r.cars,
    isGift: r.is_gift,
    recipientName: r.recipient_name,
    paid: r.paid,
    total: r.total_amount,
    status: r.view_status,
    bookedOn: new Date(r.booked_on).toISOString(),
    addedByAdmin: r.added_by_admin,
    gameCodes: r.codes,
  }
}

export async function listBookings(f: BookingFilters): Promise<{ rows: BookingRow[]; total: number; page: number; pages: number }> {
  const full = await fullCities()
  const params: unknown[] = [full]
  const where = buildWhere(f, params)
  const count = await pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM sf_registrations r ${where}`, params)
  const total = count.rows[0]?.n ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const page = Math.min(Math.max(1, Math.floor(f.page ?? 1)), pages)
  const res = await pool.query<ListRow>(
    `${LIST_SELECT} ${where} ORDER BY coalesce(r.paid_at, r.created_at) DESC, r.id DESC LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
    params,
  )
  return { rows: res.rows.map(toRow), total, page, pages }
}

/** Every matching booking, for the CSV export. */
export async function exportBookings(f: BookingFilters): Promise<BookingRow[]> {
  const full = await fullCities()
  const params: unknown[] = [full]
  const where = buildWhere(f, params)
  const res = await pool.query<ListRow>(`${LIST_SELECT} ${where} ORDER BY coalesce(r.paid_at, r.created_at) DESC LIMIT 20000`, params)
  return res.rows.map(toRow)
}

export async function bookingTotals(): Promise<{ drivers: number; entries: number; addedLater: number }> {
  const res = await pool.query<{ drivers: number; entries: number; added: number }>(
    `SELECT (SELECT count(*)::int FROM sf_registrations WHERE status = 'paid') AS drivers,
            (SELECT count(*)::int FROM sf_entries WHERE status IN ('prereg_paid', 'confirmed')) AS entries,
            (SELECT count(*)::int FROM sf_entries WHERE status IN ('prereg_paid', 'confirmed') AND added_later) AS added`,
  )
  const r = res.rows[0]
  return { drivers: r?.drivers ?? 0, entries: r?.entries ?? 0, addedLater: r?.added ?? 0 }
}

export type BookingDetail = BookingRow & {
  recipientEmail: string | null
  recipientPhone: string | null
  notifyRecipient: boolean
  carCount: number
  pricePerCar: number
  discountPerCar: number
  preRegPerCar: number
  preRegAmount: number
  balanceAmount: number
  preRegPaidOn: string | null
  balancePaidOn: string | null
  refundedOn: string | null
  refundAmount: number | null
  movedFrom: string | null
  confirmationSentOn: string | null
  cityFilled: number
  entriesPerCity: number
  payments: {
    id: string
    kind: string
    amount: number
    status: string
    gateway: string
    gatewayPaymentId: string | null
    paidOn: string | null
    createdOn: string
    carIds: string[]
  }[]
  /** Drive sessions picked in the members area, one per car. */
  drives: { carId: string; date: string; start: number; end: number }[]
  moveOptions: { id: string; name: string; entriesLeft: number }[]
  log: { action: string; by: string; on: string; detail: Record<string, unknown> | null }[]
}

export async function getBooking(id: string): Promise<BookingDetail | null> {
  const full = await fullCities()
  const res = await pool.query<ListRow>(`${LIST_SELECT} WHERE r.id = $2`, [full, id])
  const base = res.rows[0]
  if (!base) return null
  const [extra, payments, log, cfg, perCarCity, drives] = await Promise.all([
    pool.query(`SELECT * FROM sf_registrations WHERE id = $1`, [id]),
    pool.query(
      `SELECT id, kind, amount, status, gateway, gateway_payment_id, paid_at, created_at, detail
         FROM sf_payments WHERE registration_id = $1 ORDER BY created_at`,
      [id],
    ),
    pool
      .query(`SELECT action, admin_email, created_at, detail FROM sf_admin_log WHERE registration_id = $1 ORDER BY created_at DESC LIMIT 20`, [id])
      .catch(() => ({ rows: [] as { action: string; admin_email: string; created_at: Date; detail: Record<string, unknown> | null }[] })),
    getConfig(),
    pool.query<{ city_slug: string; car_slug: string; n: number }>(
      `SELECT e.city_slug, e.car_slug, count(*)::int AS n
         FROM sf_entries e JOIN sf_registrations r ON r.id = e.registration_id
        WHERE ${SEAT_TAKEN_SQL}
        GROUP BY e.city_slug, e.car_slug`,
    ),
    pool
      .query<{ car_slug: string; d: string; slot_start: number; slot_end: number }>(
        `SELECT car_slug, to_char(event_date, 'YYYY-MM-DD') AS d, slot_start, slot_end
           FROM sf_drive_bookings WHERE registration_id = $1 ORDER BY event_date, slot_start`,
        [id],
      )
      .catch(() => ({ rows: [] as { car_slug: string; d: string; slot_start: number; slot_end: number }[] })),
  ])
  const x = extra.rows[0]
  const capacity = cfg.entriesPerCar + cfg.bufferPerCar
  const taken = (city: string, car: string) =>
    perCarCity.rows.find((r) => r.city_slug === city && r.car_slug === car)?.n ?? 0
  const cityTaken = (city: string) => perCarCity.rows.filter((r) => r.city_slug === city).reduce((a, r) => a + r.n, 0)
  const entriesPerCity = cfg.entriesPerCar * CARS.length
  const moveOptions = CITIES.filter((c) => c.id !== base.city_slug)
    .filter((c) => base.cars.every((car) => taken(c.id, car) < capacity))
    .map((c) => ({ id: c.id, name: c.name, entriesLeft: Math.max(0, entriesPerCity - cityTaken(c.id)) }))
    .sort((a, b) => a.name.localeCompare(b.name))
  const iso = (d: Date | null | undefined) => (d ? new Date(d).toISOString() : null)
  return {
    ...toRow(base),
    recipientEmail: x.recipient_email,
    recipientPhone: x.recipient_phone,
    notifyRecipient: x.notify_recipient,
    carCount: x.car_count,
    pricePerCar: x.price_per_car,
    discountPerCar: x.discount_per_car,
    preRegPerCar: x.prereg_per_car,
    preRegAmount: x.prereg_amount,
    balanceAmount: x.balance_amount,
    preRegPaidOn: iso(x.paid_at),
    balancePaidOn: iso(x.balance_paid_at),
    refundedOn: iso(x.refunded_at),
    refundAmount: x.refund_amount ?? null,
    movedFrom: x.moved_from ?? null,
    confirmationSentOn: iso(x.confirmation_sent_at),
    cityFilled: cityTaken(base.city_slug),
    entriesPerCity,
    payments: payments.rows.map((p) => ({
      id: p.id,
      kind: p.kind,
      amount: p.amount,
      status: p.status,
      gateway: p.gateway,
      gatewayPaymentId: p.gateway_payment_id,
      paidOn: iso(p.paid_at),
      createdOn: new Date(p.created_at).toISOString(),
      carIds: Array.isArray(p.detail?.cars) ? (p.detail.cars as string[]) : [],
    })),
    drives: drives.rows.map((d) => ({ carId: d.car_slug, date: d.d, start: d.slot_start, end: d.slot_end })),
    moveOptions: x.status === "paid" ? moveOptions : [],
    log: log.rows.map((l) => ({ action: l.action, by: l.admin_email, on: new Date(l.created_at).toISOString(), detail: l.detail })),
  }
}

export type ActionResult = { ok: true; message: string; id?: string } | { ok: false; error: string }

/**
 * Marks a booking refunded and frees its entries. The money itself is refunded in the
 * Razorpay dashboard (client's choice), so this only records it.
 */
export async function markRefunded(admin: Admin, id: string, emailBuyer: boolean): Promise<ActionResult> {
  const client = await pool.connect()
  let reg: { buyer_name: string; buyer_email: string; city_slug: string } | null = null
  let amount = 0
  try {
    await client.query("BEGIN")
    const r = await client.query(`SELECT status, buyer_name, buyer_email, city_slug FROM sf_registrations WHERE id = $1 FOR UPDATE`, [id])
    const row = r.rows[0]
    if (!row) {
      await client.query("ROLLBACK")
      return { ok: false, error: "Booking not found." }
    }
    if (row.status !== "paid") {
      await client.query("ROLLBACK")
      return { ok: false, error: row.status === "refunded" ? "This booking is already refunded." : "Only paid bookings can be refunded." }
    }
    const paid = await client.query<{ n: number }>(
      `SELECT coalesce(sum(amount_paid), 0)::int AS n FROM sf_payments WHERE registration_id = $1 AND status = 'paid'`,
      [id],
    )
    amount = paid.rows[0]?.n ?? 0
    await client.query(
      `UPDATE sf_registrations SET status = 'refunded', refunded_at = now(), refund_amount = $2, updated_at = now() WHERE id = $1`,
      [id, amount],
    )
    await client.query(`UPDATE sf_entries SET status = 'cancelled', hold_expires_at = NULL WHERE registration_id = $1`, [id])
    // The drive sessions they picked are free for other drivers again.
    await client.query(`DELETE FROM sf_drive_bookings WHERE registration_id = $1`, [id])
    await client.query("COMMIT")
    reg = row
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("[speedfest] markRefunded failed:", err)
    return { ok: false, error: "Could not mark the refund. Please try again." }
  } finally {
    client.release()
  }
  await logAdmin(admin.email, "refund", id, { amount, emailBuyer })
  if (emailBuyer && reg) {
    const city = getCity(reg.city_slug)?.name ?? reg.city_slug
    await sendEmail({
      to: reg.buyer_email,
      subject: `Your Speedfest refund of ${inr(amount)} has been processed`,
      body: [
        `Hi ${reg.buyer_name.split(" ")[0]},`,
        "",
        `We have refunded ${inr(amount)} for your Speedfest booking in ${city} (${id}). It goes back to the payment method you used, usually within 5 to 7 working days.`,
        "",
        "Questions? Reply to this email or WhatsApp us on +91 8951806104.",
        "",
        "Team Turboride",
      ].join("\n"),
    }).catch((err) => console.error("[speedfest] refund email failed:", err))
  }
  return { ok: true, message: `Marked as refunded (${inr(amount)}). The entries are free again.` }
}

/** Moves a paid booking to another city, if every one of its cars has an entry left there. */
export async function moveBooking(admin: Admin, id: string, toCity: string): Promise<ActionResult> {
  const target = getCity(toCity)
  if (!target) return { ok: false, error: "Choose a city." }
  const cfg = await getConfig()
  const capacity = cfg.entriesPerCar + cfg.bufferPerCar
  const client = await pool.connect()
  let fromCity = ""
  try {
    await client.query("BEGIN")
    const cur = await client.query(`SELECT city_slug FROM sf_registrations WHERE id = $1`, [id])
    fromCity = cur.rows[0]?.city_slug
    if (!fromCity) {
      await client.query("ROLLBACK")
      return { ok: false, error: "Booking not found." }
    }
    if (fromCity === target.id) {
      await client.query("ROLLBACK")
      return { ok: false, error: "The booking is already in that city." }
    }
    // Same lock order as everywhere: by city id, so two moves can never deadlock.
    for (const c of [fromCity, target.id].sort()) {
      await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`sf_city:${c}`])
    }
    const r = await client.query(`SELECT status, city_slug FROM sf_registrations WHERE id = $1 FOR UPDATE`, [id])
    if (r.rows[0]?.status !== "paid" || r.rows[0]?.city_slug !== fromCity) {
      await client.query("ROLLBACK")
      return { ok: false, error: "Only paid bookings can be moved." }
    }
    const cars = await client.query<{ car_slug: string }>(
      `SELECT car_slug FROM sf_entries WHERE registration_id = $1 AND status IN ('prereg_paid', 'confirmed')`,
      [id],
    )
    const taken = await client.query<{ car_slug: string; n: number }>(
      `SELECT e.car_slug, count(*)::int AS n FROM sf_entries e JOIN sf_registrations r ON r.id = e.registration_id
        WHERE e.city_slug = $1 AND ${SEAT_TAKEN_SQL}
        GROUP BY e.car_slug`,
      [target.id],
    )
    const full = cars.rows.map((c) => c.car_slug).filter((car) => (taken.rows.find((t) => t.car_slug === car)?.n ?? 0) >= capacity)
    if (full.length) {
      await client.query("ROLLBACK")
      return { ok: false, error: `${carNames(full)} ${full.length === 1 ? "is" : "are"} full in ${target.name}.` }
    }
    await client.query(
      `UPDATE sf_registrations SET city_slug = $2, moved_from = coalesce(moved_from, $3), updated_at = now() WHERE id = $1`,
      [id, target.id, fromCity],
    )
    await client.query(`UPDATE sf_entries SET city_slug = $2 WHERE registration_id = $1`, [id, target.id])
    // Sessions were picked on the old city's dates, so the driver picks again in the new city.
    await client.query(`DELETE FROM sf_drive_bookings WHERE registration_id = $1`, [id])
    await client.query("COMMIT")
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("[speedfest] moveBooking failed:", err)
    return { ok: false, error: "Could not move the booking. Please try again." }
  } finally {
    client.release()
  }
  await logAdmin(admin.email, "move", id, { from: fromCity, to: target.id })
  return { ok: true, message: `Moved to ${target.name}. The game codes stay the same. Any drive sessions picked in the old city were cleared.` }
}

export async function resendConfirmation(admin: Admin, id: string): Promise<ActionResult> {
  const r = await pool.query(`SELECT status FROM sf_registrations WHERE id = $1`, [id])
  if (!r.rows[0]) return { ok: false, error: "Booking not found." }
  if (r.rows[0].status !== "paid") return { ok: false, error: "Only paid bookings have a confirmation email." }
  const ok = await sendConfirmationEmails(id, { resend: true })
  await logAdmin(admin.email, "resend_confirmation", id, { ok })
  return ok ? { ok: true, message: "Confirmation email sent again." } : { ok: false, error: "The email could not be sent. Check the email settings." }
}

export type ManualBookingInput = {
  name: string
  email: string
  phone: string
  city: string
  cars: string[]
  payment: "prereg" | "full"
  reference: string
}

/**
 * Records a booking whose payment went through but was not recorded (or was paid offline).
 * No payment is taken. Seats are checked under the same city lock as the public flow; the
 * admin may book a paused city or car, but never past the entries limit.
 */
export async function addManualBooking(admin: Admin, input: ManualBookingInput): Promise<ActionResult> {
  const person = validPerson({ name: input.name, email: input.email, phone: cleanPhone(input.phone) }, "the driver's")
  if (typeof person === "string") return { ok: false, error: person.replace("for the recipient", "for the driver") }
  const city = getCity(input.city)
  if (!city) return { ok: false, error: "Choose a city." }
  const carIds = Array.from(new Set(input.cars)).filter((id) => CARS.some((c) => c.id === id))
  if (!carIds.length) return { ok: false, error: "Pick at least one car." }
  const reference = (input.reference ?? "").trim()
  if (reference.length < 4 || reference.length > 80) return { ok: false, error: "Enter the payment reference (payment ID or UTR)." }
  const payment = input.payment === "full" ? "full" : "prereg"

  const dup = await pool.query(`SELECT registration_id FROM sf_payments WHERE gateway_payment_id = $1 AND status = 'paid' LIMIT 1`, [reference])
  if (dup.rows[0]) return { ok: false, error: `That payment reference is already on booking ${dup.rows[0].registration_id}.` }

  const cfg = await getConfig()
  const q = quote(carIds.length, cfg)
  const discountPerCar = Math.round((cfg.pricePerCar * cfg.discountPercent) / 100)
  const capacity = cfg.entriesPerCar + cfg.bufferPerCar
  const regId = `SF-${randomCode(6)}`
  const stamp = Date.now().toString(36).toUpperCase()

  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`sf_city:${city.id}`])
    const taken = await client.query<{ car_slug: string; n: number }>(
      `SELECT e.car_slug, count(*)::int AS n FROM sf_entries e JOIN sf_registrations r ON r.id = e.registration_id
        WHERE e.city_slug = $1 AND ${SEAT_TAKEN_SQL}
        GROUP BY e.car_slug`,
      [city.id],
    )
    const full = carIds.filter((car) => (taken.rows.find((t) => t.car_slug === car)?.n ?? 0) >= capacity)
    if (full.length) {
      await client.query("ROLLBACK")
      return { ok: false, error: `${carNames(full)} ${full.length === 1 ? "is" : "are"} full in ${city.name}.` }
    }
    await client.query(
      `INSERT INTO sf_registrations
         (id, city_slug, buyer_name, buyer_email, buyer_phone, car_count, price_per_car, discount_per_car, prereg_per_car,
          total_amount, prereg_amount, balance_amount, status, hold_expires_at, paid_at, balance_paid_at, added_by_admin, source)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'paid', now(), now(), $13, true, $14)`,
      [
        regId,
        city.id,
        person.name,
        person.email,
        person.phone,
        carIds.length,
        cfg.pricePerCar,
        discountPerCar,
        cfg.preRegPerCar,
        q.total,
        q.preReg,
        q.balance,
        payment === "full" ? new Date() : null,
        JSON.stringify({ manual: true, by: admin.email, reference, payment }),
      ],
    )
    for (const car of carIds) {
      await client.query(`INSERT INTO sf_entries (registration_id, city_slug, car_slug, status) VALUES ($1, $2, $3, 'held')`, [
        regId,
        city.id,
        car,
      ])
    }
    await issueGameCodes(client, regId, city.id, payment === "full" ? "confirmed" : "prereg_paid")
    await client.query(
      `INSERT INTO sf_payments (id, registration_id, kind, amount, gateway, gateway_payment_id, status, amount_paid, paid_at)
       VALUES ($1, $2, 'prereg', $3, 'manual', $4, 'paid', $3, now())`,
      [`SFM-${stamp}-${randomCode(4)}`, regId, q.preReg, reference],
    )
    if (payment === "full" && q.balance > 0) {
      await client.query(
        `INSERT INTO sf_payments (id, registration_id, kind, amount, gateway, gateway_payment_id, status, amount_paid, paid_at)
         VALUES ($1, $2, 'balance', $3, 'manual', $4, 'paid', $3, now())`,
        [`SFM-${stamp}-${randomCode(4)}`, regId, q.balance, reference],
      )
    }
    await client.query("COMMIT")
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("[speedfest] addManualBooking failed:", err)
    return { ok: false, error: "Could not add the booking. Please try again." }
  } finally {
    client.release()
  }
  await logAdmin(admin.email, "manual_booking", regId, { reference, payment, cars: carIds, city: city.id })
  await sendConfirmationEmails(regId).catch((err) => console.error("[speedfest] manual booking emails failed:", err))
  return { ok: true, id: regId, message: `Booking ${regId} added. The confirmation email is on its way.` }
}
