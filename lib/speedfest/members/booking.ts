import "server-only"
import type { PoolClient } from "pg"
import { pool } from "@/lib/db"
import { getCitySchedules, getWorkingDay } from "../admin/settings"
import { CARS, carNames, getCar, getCity } from "../catalog"
import { getCityStates, getConfig } from "../config"
import { sendDriveBookedEmail } from "../member-emails"
import { razorpayCreateLink } from "../razorpay"
import { bonusLines } from "../bonuses"
import { addedCarPrice, bookedBonuses, cleanPhone, PHONE_RE, randomCode, type PaymentDetail } from "../registrations"
import { formatTime, sessionsFor } from "../schedule"
import { SEAT_TAKEN_SQL, getSeatCounts, rankCities } from "../seats"
import { getSharedSettings } from "../site-settings"

/** Today in India, as YYYY-MM-DD. */
export function todayIst(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())
}

const dayFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" })
/** "2027-02-06" -> Sat, 6 Feb 2027 */
export function eventDay(ymd: string): string {
  const parts = dayFmt.formatToParts(new Date(`${ymd}T00:00:00Z`))
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? ""
  return `${get("weekday")}, ${get("day")} ${get("month")} ${get("year")}`
}

export type MemberCar = { id: string; name: string; image: string; gameCode: string | null; confirmed: boolean }

export type OpenPayment = { kind: "balance" | "addon"; url: string; carIds: string[]; amount: number; until: string }

export type DriveSlot = { carId: string; date: string; start: number; end: number }

export type MemberBooking = {
  id: string
  cityId: string
  cityName: string
  buyerName: string
  buyerEmail: string
  buyerPhone: string
  isGift: boolean
  recipientName: string | null
  refunded: boolean
  refundAmount: number | null
  cars: MemberCar[]
  pricePerCar: number
  discountPerCar: number
  preRegPerCar: number
  total: number
  preRegAmount: number
  /** Second payment, when the city fills. */
  balanceAmount: number
  secondPercent: number
  eventDayAmount: number
  preRegPaidOn: string | null
  balancePaidOn: string | null
  eventDayPaidOn: string | null
  lapsPerCar: number
  comboPercent: number
  comboDiscount: number
  bonuses: string[]
  gameCodeCount: number
  /** What adding one car costs now, on event day and in total. */
  addCar: { today: number; second: number; eventDay: number }
  openPayment: OpenPayment | null
}

export type MemberView = {
  email: string
  bookings: { id: string; cityName: string; carCount: number; refunded: boolean }[]
  booking: MemberBooking | null
  entriesPerCar: number
  entriesPerCity: number
  gstPercent: number
  city: { filled: number; paidFilled: number; perCar: Record<string, number>; rank: number; full: boolean }
  ranking: { id: string; name: string; filled: number }[]
  /** Cars the member can still add, with entries left. Empty with a reason when adding is closed. */
  addable: { id: string; name: string; image: string; left: number }[]
  addClosedReason: string | null
  balance: { payable: boolean; reason: string | null }
  schedule: {
    dates: string[]
    sessions: { start: number; end: number; label: string }[]
    sessionMinutes: number
    locationUrl: string | null
    mine: DriveSlot[]
    /** Sessions taken by other drivers in this city: one driver per car per session. */
    taken: DriveSlot[]
    today: string
  }
}

type RegRow = {
  id: string
  city_slug: string
  buyer_name: string
  buyer_email: string
  buyer_phone: string
  is_gift: boolean
  recipient_name: string | null
  status: string
  car_count: number
  price_per_car: number
  discount_per_car: number
  prereg_per_car: number
  total_amount: number
  prereg_amount: number
  balance_amount: number
  paid_at: Date | null
  balance_paid_at: Date | null
  refund_amount: number | null
  second_percent: number
  event_day_amount: number
  event_day_paid_at: Date | null
  laps_per_car: number
  has_bonuses: boolean
  combo_percent: number
  combo_discount: number
  reel_ids: string[] | null
  passenger_cars: string[] | null
  game_code_count: number | null
}

const iso = (d: Date | null) => (d ? new Date(d).toISOString() : null)

async function openPaymentFor(db: Pick<PoolClient, "query">, regId: string, holdMinutes: number): Promise<OpenPayment | null> {
  const r = await db.query<{ kind: "balance" | "addon"; amount: number; detail: PaymentDetail | null; until: Date }>(
    `SELECT kind, amount, detail, created_at + make_interval(mins => $2) AS until FROM sf_payments
      WHERE registration_id = $1 AND kind IN ('balance', 'addon') AND status = 'created'
        AND created_at > now() - make_interval(mins => $2) AND detail ? 'url'
      ORDER BY created_at DESC LIMIT 1`,
    [regId, holdMinutes],
  )
  const p = r.rows[0]
  if (!p?.detail?.url) return null
  return { kind: p.kind, url: p.detail.url, carIds: p.detail.cars ?? [], amount: p.amount, until: new Date(p.until).toISOString() }
}

/** Everything the members page shows. `regId` picks one booking when the email has several. */
export async function getMemberView(email: string, regId?: string | null): Promise<MemberView> {
  const regs = await pool.query<RegRow>(
    `SELECT id, city_slug, buyer_name, buyer_email, buyer_phone, is_gift, recipient_name, status, car_count, price_per_car,
            discount_per_car, prereg_per_car, total_amount, prereg_amount, balance_amount, paid_at, balance_paid_at, refund_amount,
            second_percent, event_day_amount, event_day_paid_at, laps_per_car, has_bonuses, combo_percent, combo_discount,
            reel_ids, passenger_cars, game_code_count
       FROM sf_registrations WHERE lower(buyer_email) = $1 AND status IN ('paid', 'refunded')
      ORDER BY (status = 'paid') DESC, paid_at DESC NULLS LAST`,
    [email],
  )
  const [cfg, states, seats, schedules, workingDay] = await Promise.all([
    getConfig(),
    getCityStates(),
    getSeatCounts(),
    getCitySchedules(),
    getWorkingDay(),
  ])
  const entriesPerCity = cfg.entriesPerCar * CARS.length
  const ranked = rankCities(seats)
  const base: MemberView = {
    email,
    bookings: regs.rows.map((r) => ({
      id: r.id,
      cityName: getCity(r.city_slug)?.name ?? r.city_slug,
      carCount: r.car_count,
      refunded: r.status === "refunded",
    })),
    booking: null,
    entriesPerCar: cfg.entriesPerCar,
    entriesPerCity,
    gstPercent: cfg.gstPercent,
    city: { filled: 0, paidFilled: 0, perCar: {}, rank: 0, full: false },
    ranking: ranked.map((x) => ({ id: x.city.id, name: x.city.name, filled: x.filled })),
    addable: [],
    addClosedReason: null,
    balance: { payable: false, reason: null },
    schedule: { dates: [], sessions: [], sessionMinutes: workingDay.sessionMinutes, locationUrl: null, mine: [], taken: [], today: todayIst() },
  }
  const reg = regs.rows.find((r) => r.id === regId) ?? regs.rows[0]
  if (!reg) return base

  const cityName = getCity(reg.city_slug)?.name ?? reg.city_slug
  const [entries, paidFilled, open, drives] = await Promise.all([
    pool.query<{ id: string; car_slug: string; game_code: string | null; status: string }>(
      `SELECT id, car_slug, game_code, status FROM sf_entries
        WHERE registration_id = $1 AND status IN ('prereg_paid', 'confirmed') ORDER BY id`,
      [reg.id],
    ),
    pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM sf_entries WHERE city_slug = $1 AND status IN ('prereg_paid', 'confirmed')`, [
      reg.city_slug,
    ]),
    reg.status === "paid" ? openPaymentFor(pool, reg.id, cfg.holdMinutes) : Promise.resolve(null),
    pool.query<{ registration_id: string; car_slug: string; d: string; slot_start: number; slot_end: number }>(
      `SELECT registration_id, car_slug, to_char(event_date, 'YYYY-MM-DD') AS d, slot_start, slot_end
         FROM sf_drive_bookings WHERE city_slug = $1`,
      [reg.city_slug],
    ),
  ])

  const cars: MemberCar[] = entries.rows.map((e) => {
    const car = getCar(e.car_slug)
    return { id: e.car_slug, name: car?.name ?? e.car_slug, image: car?.image ?? "", gameCode: e.game_code, confirmed: e.status === "confirmed" }
  })
  const refunded = reg.status === "refunded"
  const citySeats = seats[reg.city_slug] ?? { filled: 0, perCar: {} }
  const state = states[reg.city_slug]
  const full = (paidFilled.rows[0]?.n ?? 0) >= entriesPerCity

  // Adding cars: same checks as a new sign-up.
  const capacity = cfg.entriesPerCar + cfg.bufferPerCar
  let addClosedReason: string | null = null
  if (refunded) addClosedReason = "This booking was refunded."
  else if (reg.event_day_paid_at) addClosedReason = "Your booking is paid in full, so cars can no longer be added here."
  else if (cfg.bookingsPaused) addClosedReason = "Adding cars is paused right now."
  else if (!state?.preregOpen) addClosedReason = `Adding cars in ${cityName} is paused right now.`
  const addable = addClosedReason
    ? []
    : CARS.filter((c) => !cars.some((x) => x.id === c.id) && !state?.pausedCars.includes(c.id))
        .map((c) => ({ id: c.id, name: c.name, image: c.image, left: Math.max(0, capacity - (citySeats.perCar[c.id] ?? 0)) }))

  // Second payment.
  let balanceReason: string | null = null
  if (refunded) balanceReason = "This booking was refunded."
  else if (reg.balance_paid_at) balanceReason = null
  else if (reg.balance_amount <= 0) balanceReason = "Nothing left to pay."
  else if (!state?.secondOpen) balanceReason = `Second payments in ${cityName} are paused right now. We will email you when they open.`
  else if (open?.kind === "addon") balanceReason = "Finish adding your cars first, then make the second payment."

  const one = addedCarPrice(reg)
  const schedule = schedules[reg.city_slug]
  const mine: DriveSlot[] = []
  const taken: DriveSlot[] = []
  for (const d of drives.rows) {
    const slot = { carId: d.car_slug, date: d.d, start: d.slot_start, end: d.slot_end }
    if (d.registration_id === reg.id) mine.push(slot)
    else taken.push(slot)
  }

  return {
    ...base,
    booking: {
      id: reg.id,
      cityId: reg.city_slug,
      cityName,
      buyerName: reg.buyer_name,
      buyerEmail: reg.buyer_email,
      buyerPhone: reg.buyer_phone,
      isGift: reg.is_gift,
      recipientName: reg.recipient_name,
      refunded,
      refundAmount: reg.refund_amount,
      cars,
      pricePerCar: reg.price_per_car,
      discountPerCar: reg.discount_per_car,
      preRegPerCar: reg.prereg_per_car,
      total: reg.total_amount,
      preRegAmount: reg.prereg_amount,
      balanceAmount: reg.balance_amount,
      secondPercent: reg.second_percent,
      eventDayAmount: reg.event_day_amount,
      preRegPaidOn: iso(reg.paid_at),
      balancePaidOn: iso(reg.balance_paid_at),
      eventDayPaidOn: iso(reg.event_day_paid_at),
      lapsPerCar: reg.laps_per_car,
      comboPercent: reg.combo_percent,
      comboDiscount: reg.combo_discount,
      bonuses: bonusLines(bookedBonuses(reg)),
      gameCodeCount: reg.game_code_count ?? cars.length,
      addCar: reg.balance_paid_at
        ? { today: one.preReg + one.second, second: 0, eventDay: one.eventDay }
        : { today: one.preReg, second: one.second, eventDay: one.eventDay },
      openPayment: open,
    },
    city: {
      filled: citySeats.filled,
      paidFilled: paidFilled.rows[0]?.n ?? 0,
      perCar: citySeats.perCar,
      rank: ranked.findIndex((x) => x.city.id === reg.city_slug) + 1,
      full,
    },
    addable,
    addClosedReason,
    balance: { payable: !refunded && !reg.balance_paid_at && !balanceReason, reason: balanceReason },
    schedule: {
      dates: schedule?.dates ?? [],
      sessions: sessionsFor(workingDay),
      sessionMinutes: workingDay.sessionMinutes,
      locationUrl: schedule?.showLocation && schedule.locationUrl ? schedule.locationUrl : null,
      mine,
      taken,
      today: todayIst(),
    },
  }
}

export type StartResult = { ok: true; redirectUrl: string } | { ok: false; error: string }

/** The member's own paid booking, locked for the transaction. */
async function lockOwnBooking(client: PoolClient, email: string, regId: string) {
  const r = await client.query<RegRow>(`SELECT * FROM sf_registrations WHERE id = $1 AND lower(buyer_email) = $2 FOR UPDATE`, [
    regId,
    email,
  ])
  return r.rows[0] ?? null
}

async function makeLink(
  ref: string,
  amount: number,
  description: string,
  customer: { name: string; email: string; phone: string },
  holdMinutes: number,
  origin: string,
): Promise<{ ok: true; url: string; linkId: string | null } | { ok: false }> {
  const shared = await getSharedSettings()
  const callbackUrl = `${origin}/members/callback?ref=${encodeURIComponent(ref)}`
  if (shared.paymentSimulation) return { ok: true, url: `${callbackUrl}&sim=1`, linkId: null }
  const link = await razorpayCreateLink(
    { keyId: shared.razorpayKeyId, keySecret: shared.razorpayKeySecret },
    {
      reference: ref,
      amountPaise: amount * 100,
      callbackUrl,
      description,
      expireBy: new Date(Date.now() + Math.max(holdMinutes, 16) * 60_000),
      customer,
    },
  )
  if (!link.ok) {
    console.error("[speedfest] Razorpay link failed:", link.error)
    return { ok: false }
  }
  return { ok: true, url: link.url, linkId: link.linkId }
}

async function paymentsReady(): Promise<{ ok: true; simulate: boolean } | { ok: false; error: string }> {
  const shared = await getSharedSettings()
  if (!shared.paymentSimulation && !(shared.razorpayKeyId && shared.razorpayKeySecret)) {
    return { ok: false, error: "Payments are unavailable right now. Please try again shortly." }
  }
  return { ok: true, simulate: shared.paymentSimulation }
}

async function failPayment(ref: string) {
  await pool.query(`UPDATE sf_payments SET status = 'failed', updated_at = now() WHERE id = $1 AND status = 'created'`, [ref]).catch(() => {})
  await pool.query(`DELETE FROM sf_entries WHERE payment_id = $1 AND status = 'held'`, [ref]).catch(() => {})
}

/** Paid seats left per car in a city: the most drivers who can confirm a car with the second payment. */
async function paidSeatsTaken(client: PoolClient, cityId: string, exceptReg: string, holdMinutes: number) {
  const r = await client.query<{ car_slug: string; n: number }>(
    `SELECT car_slug, sum(n)::int AS n FROM (
       SELECT e.car_slug, count(*) AS n FROM sf_entries e
        WHERE e.city_slug = $1 AND e.status = 'confirmed' AND e.registration_id <> $2
        GROUP BY e.car_slug
       UNION ALL
       SELECT c.car AS car_slug, count(*) AS n
         FROM sf_payments p JOIN sf_registrations r ON r.id = p.registration_id,
              jsonb_array_elements_text(coalesce(p.detail->'cars', '[]'::jsonb)) AS c(car)
        WHERE r.city_slug = $1 AND r.id <> $2 AND p.status = 'created' AND p.kind = 'balance'
          AND p.created_at > now() - make_interval(mins => $3)
        GROUP BY c.car
     ) t GROUP BY car_slug`,
    [cityId, exceptReg, holdMinutes],
  )
  return new Map(r.rows.map((x) => [x.car_slug, x.n]))
}

/** Starts the second payment. Before the city fills this is the optional pre-pay. */
export async function startBalancePayment(email: string, regId: string, origin: string): Promise<StartResult> {
  const ready = await paymentsReady()
  if (!ready.ok) return ready
  const [cfg, states] = await Promise.all([getConfig(), getCityStates()])
  const ref = `SFP-${Date.now().toString(36).toUpperCase()}-${randomCode(4)}`
  let reg: RegRow | null = null
  let cars: string[] = []
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    reg = await lockOwnBooking(client, email, regId)
    if (!reg || reg.status !== "paid") {
      await client.query("ROLLBACK")
      return { ok: false, error: "We could not find that booking." }
    }
    const cityName = getCity(reg.city_slug)?.name ?? reg.city_slug
    if (reg.balance_paid_at) {
      await client.query("ROLLBACK")
      return { ok: false, error: "Your second payment is already done." }
    }
    if (reg.balance_amount <= 0) {
      await client.query("ROLLBACK")
      return { ok: false, error: "Nothing left to pay." }
    }
    if (!states[reg.city_slug]?.secondOpen) {
      await client.query("ROLLBACK")
      return { ok: false, error: `Second payments in ${cityName} are paused right now. We will email you when they open.` }
    }
    const open = await openPaymentFor(client, reg.id, cfg.holdMinutes)
    if (open?.kind === "balance") {
      // Same payment still open: send them back to it instead of making a second link.
      await client.query("ROLLBACK")
      return { ok: true, redirectUrl: open.url }
    }
    if (open?.kind === "addon") {
      await client.query("ROLLBACK")
      return { ok: false, error: "Finish adding your cars first, then make the second payment." }
    }
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`sf_paid:${reg.city_slug}`])
    const entries = await client.query<{ car_slug: string }>(
      `SELECT car_slug FROM sf_entries WHERE registration_id = $1 AND status = 'prereg_paid' ORDER BY id`,
      [reg.id],
    )
    cars = entries.rows.map((e) => e.car_slug)
    const taken = await paidSeatsTaken(client, reg.city_slug, reg.id, cfg.holdMinutes)
    const full = cars.filter((c) => (taken.get(c) ?? 0) >= cfg.paidSeatsPerCar)
    if (full.length) {
      await client.query("ROLLBACK")
      return {
        ok: false,
        error: `All paid seats for the ${carNames(full)} in ${cityName} are taken right now. Please contact us and we will sort it out.`,
      }
    }
    await client.query(
      `INSERT INTO sf_payments (id, registration_id, kind, amount, gateway, status, detail)
       VALUES ($1, $2, 'balance', $3, $4, 'created', $5)`,
      [ref, reg.id, reg.balance_amount, ready.simulate ? "simulation" : "razorpay", JSON.stringify({ cars })],
    )
    await client.query("COMMIT")
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("[speedfest] startBalancePayment failed:", err)
    return { ok: false, error: "Something went wrong. Please try again." }
  } finally {
    client.release()
  }

  const cityName = getCity(reg.city_slug)?.name ?? reg.city_slug
  const link = await makeLink(
    ref,
    reg.balance_amount,
    `Speedfest ${cityName} second payment, ${cars.length} car${cars.length === 1 ? "" : "s"} (${reg.id})`,
    { name: reg.buyer_name, email: reg.buyer_email, phone: reg.buyer_phone },
    cfg.holdMinutes,
    origin,
  )
  if (!link.ok) {
    await failPayment(ref)
    return { ok: false, error: "We could not start the payment. Please try again." }
  }
  await pool.query(
    `UPDATE sf_payments SET gateway_order_id = $2, detail = detail || jsonb_build_object('url', $3::text), updated_at = now() WHERE id = $1`,
    [ref, link.linkId, link.url],
  )
  return { ok: true, redirectUrl: link.url }
}

/** Starts the payment for cars added to a booking. Seats are held while the member pays. */
export async function startAddCars(email: string, regId: string, carIdsRaw: string[], origin: string): Promise<StartResult> {
  const carIds = Array.from(new Set((carIdsRaw ?? []).map(String))).filter((id) => CARS.some((c) => c.id === id))
  if (!carIds.length) return { ok: false, error: "Pick at least one car to add." }
  const ready = await paymentsReady()
  if (!ready.ok) return ready
  const [cfg, states] = await Promise.all([getConfig(), getCityStates()])
  const ref = `SFP-${Date.now().toString(36).toUpperCase()}-${randomCode(4)}`
  let reg: RegRow | null = null
  let amount = 0
  let secondPaid = false
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    reg = await lockOwnBooking(client, email, regId)
    if (!reg || reg.status !== "paid") {
      await client.query("ROLLBACK")
      return { ok: false, error: "We could not find that booking." }
    }
    if (reg.event_day_paid_at) {
      await client.query("ROLLBACK")
      return { ok: false, error: "Your booking is paid in full, so cars can no longer be added here." }
    }
    const city = getCity(reg.city_slug)
    const cityName = city?.name ?? reg.city_slug
    const state = states[reg.city_slug]
    if (cfg.bookingsPaused) {
      await client.query("ROLLBACK")
      return { ok: false, error: "Adding cars is paused right now. Please try again later." }
    }
    if (!state?.preregOpen) {
      await client.query("ROLLBACK")
      return { ok: false, error: `Adding cars in ${cityName} is paused right now.` }
    }
    const paused = carIds.filter((id) => state.pausedCars.includes(id))
    if (paused.length) {
      await client.query("ROLLBACK")
      return { ok: false, error: `${carNames(paused)} ${paused.length === 1 ? "is" : "are"} paused in ${cityName}.` }
    }

    // A payment still open for this booking: resume it if it is the same cars, otherwise wait.
    const open = await openPaymentFor(client, reg.id, cfg.holdMinutes)
    if (open?.kind === "addon") {
      const same = open.carIds.length === carIds.length && carIds.every((c) => open.carIds.includes(c))
      await client.query("ROLLBACK")
      if (same) return { ok: true, redirectUrl: open.url }
      return { ok: false, error: `You have a payment open for the ${carNames(open.carIds)}. Finish it, or try again in ${cfg.holdMinutes} minutes.` }
    }
    if (open?.kind === "balance") {
      await client.query("ROLLBACK")
      return { ok: false, error: "Your second payment is open. Finish it first, then add cars." }
    }

    // Clear holds from add-car payments that were never finished.
    const stale = await client.query<{ payment_id: string }>(
      `DELETE FROM sf_entries e WHERE e.registration_id = $1 AND e.status = 'held' AND e.payment_id IS NOT NULL
          AND (e.hold_expires_at IS NULL OR e.hold_expires_at <= now())
          AND NOT EXISTS (SELECT 1 FROM sf_payments p WHERE p.id = e.payment_id AND p.status = 'paid')
        RETURNING e.payment_id`,
      [reg.id],
    )
    for (const s of new Set(stale.rows.map((x) => x.payment_id))) {
      await client.query(`UPDATE sf_payments SET status = 'failed', updated_at = now() WHERE id = $1 AND status = 'created'`, [s])
    }

    const have = await client.query<{ car_slug: string }>(`SELECT car_slug FROM sf_entries WHERE registration_id = $1`, [reg.id])
    const already = carIds.filter((c) => have.rows.some((h) => h.car_slug === c))
    if (already.length) {
      await client.query("ROLLBACK")
      return { ok: false, error: `The ${carNames(already)} ${already.length === 1 ? "is" : "are"} already in your booking.` }
    }

    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`sf_city:${reg.city_slug}`])
    const capacity = cfg.entriesPerCar + cfg.bufferPerCar
    const taken = await client.query<{ car_slug: string; n: number }>(
      `SELECT e.car_slug, count(*)::int AS n FROM sf_entries e JOIN sf_registrations r ON r.id = e.registration_id
        WHERE e.city_slug = $1 AND ${SEAT_TAKEN_SQL} GROUP BY e.car_slug`,
      [reg.city_slug],
    )
    const full = carIds.filter((c) => (taken.rows.find((t) => t.car_slug === c)?.n ?? 0) >= capacity)
    if (full.length) {
      await client.query("ROLLBACK")
      return { ok: false, error: `${carNames(full)} ${full.length === 1 ? "is" : "are"} sold out in ${cityName}.` }
    }

    // Second payment already done: the new cars' second payment is due now too, within the paid seats.
    secondPaid = Boolean(reg.balance_paid_at)
    if (secondPaid) {
      await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`sf_paid:${reg.city_slug}`])
      const paidTaken = await paidSeatsTaken(client, reg.city_slug, reg.id, cfg.holdMinutes)
      const noSeat = carIds.filter((c) => (paidTaken.get(c) ?? 0) >= cfg.paidSeatsPerCar)
      if (noSeat.length) {
        await client.query("ROLLBACK")
        return { ok: false, error: `All paid seats for the ${carNames(noSeat)} in ${cityName} are taken.` }
      }
    }
    const one = addedCarPrice(reg)
    amount = carIds.length * (secondPaid ? one.preReg + one.second : one.preReg)

    await client.query(
      `INSERT INTO sf_payments (id, registration_id, kind, amount, gateway, status, detail)
       VALUES ($1, $2, 'addon', $3, $4, 'created', $5)`,
      [ref, reg.id, amount, ready.simulate ? "simulation" : "razorpay", JSON.stringify({ cars: carIds, full: secondPaid })],
    )
    for (const car of carIds) {
      await client.query(
        `INSERT INTO sf_entries (registration_id, city_slug, car_slug, status, added_later, payment_id, hold_expires_at)
         VALUES ($1, $2, $3, 'held', true, $4, now() + make_interval(mins => $5))`,
        [reg.id, reg.city_slug, car, ref, cfg.holdMinutes],
      )
    }
    await client.query("COMMIT")
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("[speedfest] startAddCars failed:", err)
    return { ok: false, error: "Something went wrong. Please try again." }
  } finally {
    client.release()
  }

  const cityName = getCity(reg.city_slug)?.name ?? reg.city_slug
  const link = await makeLink(
    ref,
    amount,
    `Speedfest ${cityName}: add ${carIds.length} car${carIds.length === 1 ? "" : "s"} to ${reg.id}${secondPaid ? " (first and second payment)" : ""}`,
    { name: reg.buyer_name, email: reg.buyer_email, phone: reg.buyer_phone },
    cfg.holdMinutes,
    origin,
  )
  if (!link.ok) {
    await failPayment(ref)
    return { ok: false, error: "We could not start the payment. Please try again." }
  }
  await pool.query(
    `UPDATE sf_payments SET gateway_order_id = $2, detail = detail || jsonb_build_object('url', $3::text), updated_at = now() WHERE id = $1`,
    [ref, link.linkId, link.url],
  )
  return { ok: true, redirectUrl: link.url }
}

export type DriveResult = { ok: true; message: string } | { ok: false; error: string }

/** Picks or changes the session for one car. Only after the second payment, on an event date. */
export async function bookDrive(email: string, regId: string, carId: string, date: string, slotStart: number): Promise<DriveResult> {
  const car = getCar(carId)
  if (!car) return { ok: false, error: "Pick a car." }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: "Pick a date." }
  const [schedules, workingDay] = await Promise.all([getCitySchedules(), getWorkingDay()])
  const session = sessionsFor(workingDay).find((s) => s.start === Number(slotStart))
  if (!session) return { ok: false, error: "Pick a session." }

  let reg: RegRow | null = null
  let changed = false
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    reg = await lockOwnBooking(client, email, regId)
    if (!reg || reg.status !== "paid") {
      await client.query("ROLLBACK")
      return { ok: false, error: "We could not find that booking." }
    }
    if (!reg.balance_paid_at) {
      await client.query("ROLLBACK")
      return { ok: false, error: "Scheduling opens once your second payment is done." }
    }
    const dates = schedules[reg.city_slug]?.dates ?? []
    if (!dates.includes(date)) {
      await client.query("ROLLBACK")
      return { ok: false, error: "That date is not a Speedfest date in your city. Pick another one." }
    }
    if (date < todayIst()) {
      await client.query("ROLLBACK")
      return { ok: false, error: "That date has passed. Pick another one." }
    }
    const e = await client.query<{ id: string }>(
      `SELECT id FROM sf_entries WHERE registration_id = $1 AND car_slug = $2 AND status = 'confirmed'`,
      [reg.id, car.id],
    )
    const entryId = e.rows[0]?.id
    if (!entryId) {
      await client.query("ROLLBACK")
      return { ok: false, error: `The ${car.name} is not confirmed in your booking yet.` }
    }
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`sf_drive:${reg.city_slug}`])
    const clash = await client.query<{ registration_id: string; car_slug: string }>(
      `SELECT registration_id, car_slug FROM sf_drive_bookings
        WHERE city_slug = $1 AND event_date = $2::date AND entry_id <> $3
          AND slot_start < $5 AND $4 < slot_end
          AND (car_slug = $6 OR registration_id = $7)`,
      [reg.city_slug, date, entryId, session.start, session.end, car.id, reg.id],
    )
    const own = clash.rows.find((c) => c.registration_id === reg!.id)
    if (own) {
      await client.query("ROLLBACK")
      return { ok: false, error: `That session is booked for your ${getCar(own.car_slug)?.name ?? "other car"}. Pick another one.` }
    }
    if (clash.rows.length) {
      await client.query("ROLLBACK")
      return { ok: false, error: "Someone just took that session. Pick another one." }
    }
    const prev = await client.query(`SELECT 1 FROM sf_drive_bookings WHERE entry_id = $1`, [entryId])
    changed = (prev.rowCount ?? 0) > 0
    await client.query(
      `INSERT INTO sf_drive_bookings (entry_id, registration_id, city_slug, car_slug, event_date, slot_start, slot_end)
       VALUES ($1, $2, $3, $4, $5::date, $6, $7)
       ON CONFLICT (entry_id) DO UPDATE SET event_date = EXCLUDED.event_date, slot_start = EXCLUDED.slot_start,
         slot_end = EXCLUDED.slot_end, city_slug = EXCLUDED.city_slug, updated_at = now()`,
      [entryId, reg.id, reg.city_slug, car.id, date, session.start, session.end],
    )
    await client.query("COMMIT")
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {})
    // The unique index is the last guard against two drivers in one car at once.
    if ((err as { code?: string }).code === "23505") return { ok: false, error: "Someone just took that session. Pick another one." }
    console.error("[speedfest] bookDrive failed:", err)
    return { ok: false, error: "Something went wrong. Please try again." }
  } finally {
    client.release()
  }

  const when = `${eventDay(date)}, ${formatTime(session.start)} to ${formatTime(session.end)}`
  const schedule = schedules[reg.city_slug]
  await sendDriveBookedEmail({
    to: reg.buyer_email,
    name: reg.buyer_name,
    regId: reg.id,
    cityName: getCity(reg.city_slug)?.name ?? reg.city_slug,
    carName: car.name,
    when,
    locationUrl: schedule?.showLocation && schedule.locationUrl ? schedule.locationUrl : null,
    changed,
  }).catch((err) => console.error("[speedfest] drive email failed:", err))
  return { ok: true, message: `The ${car.name} is booked for ${when}.` }
}

export type ProfileResult = { ok: true; message: string } | { ok: false; error: string }

/** Name and mobile for one booking. The email is the login, so it is changed by the team only. */
export async function updateMemberProfile(email: string, regId: string, input: { name: string; phone: string }): Promise<ProfileResult> {
  const name = (input.name ?? "").trim().replace(/\s+/g, " ")
  const phone = cleanPhone(input.phone ?? "")
  if (name.length < 2 || name.length > 80) return { ok: false, error: "Enter your full name." }
  if (!PHONE_RE.test(phone)) return { ok: false, error: "Enter a valid 10-digit Indian mobile number." }
  const r = await pool.query(
    `UPDATE sf_registrations SET buyer_name = $3, buyer_phone = $4, updated_at = now()
      WHERE id = $1 AND lower(buyer_email) = $2 AND status IN ('paid', 'refunded')`,
    [regId, email, name, phone],
  )
  if (!r.rowCount) return { ok: false, error: "We could not find that booking." }
  return { ok: true, message: "Your details are updated." }
}

