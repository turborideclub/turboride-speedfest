import "server-only"
import { randomInt } from "node:crypto"
import type { PoolClient } from "pg"
import { pool } from "@/lib/db"
import { CARS, KM_PER_CAR, DRIVE, carNames, getCity, inr } from "./catalog"
import { getCityStates, getConfig, quote } from "./config"
import { getAlertAdmin } from "./admin/auth"
import { getAdminEmail, sendEmail } from "./email"
import { razorpayCreateLink, razorpayVerify } from "./razorpay"
import { SEAT_TAKEN_SQL } from "./seats"
import { getSharedSettings } from "./site-settings"
import { sendAddedCarsEmails, sendBalanceEmails } from "./member-emails"
import { checkCityFull, entriesLeft, loadRegInfo, regVars } from "./emails/automations"
import { sendTemplate } from "./emails/send"

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
export function randomCode(len: number): string {
  let s = ""
  for (let i = 0; i < len; i++) s += ALPHABET[randomInt(ALPHABET.length)]
  return s
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const PHONE_RE = /^[6-9]\d{9}$/

export function cleanPhone(raw: string): string {
  const d = (raw || "").replace(/\D/g, "")
  if (d.length === 12 && d.startsWith("91")) return d.slice(2)
  if (d.length === 11 && d.startsWith("0")) return d.slice(1)
  return d
}

export type PreRegInput = {
  city: string
  cars: string[]
  isGift: boolean
  buyer: { name: string; email: string; phone: string }
  recipient?: { name: string; email: string; phone: string }
  notifyRecipient?: boolean
  eligibility: { license: boolean; automatic: boolean }
}

export type PreRegResult = { ok: true; redirectUrl: string; reference: string } | { ok: false; error: string }

export type Person = { name: string; email: string; phone: string }

export function validPerson(p: Person | undefined, who: string): Person | string {
  const name = (p?.name ?? "").trim().replace(/\s+/g, " ")
  const email = (p?.email ?? "").trim().toLowerCase()
  const phone = cleanPhone(p?.phone ?? "")
  if (name.length < 2 || name.length > 80) return `Enter ${who} full name.`
  if (!EMAIL_RE.test(email) || email.length > 120) return `Enter a valid email address for ${who === "your" ? "you" : "the recipient"}.`
  if (!PHONE_RE.test(phone)) return `Enter a valid 10-digit Indian mobile number for ${who === "your" ? "you" : "the recipient"}.`
  return { name, email, phone }
}

/**
 * Hold seats and start the ₹1,000-per-car payment. Seats are checked and held inside one
 * transaction with a per-city lock, so two buyers can never take the last seat together.
 */
export async function createPreRegistration(input: PreRegInput, origin: string): Promise<PreRegResult> {
  const city = getCity(String(input.city ?? ""))
  if (!city) return { ok: false, error: "Choose your city." }

  const carIds = Array.from(new Set((input.cars ?? []).map(String))).filter((id) => CARS.some((c) => c.id === id))
  if (carIds.length < 1) return { ok: false, error: "Pick at least one car to continue." }
  if (carIds.length > CARS.length) return { ok: false, error: `You can pick up to ${CARS.length} cars.` }

  if (!input.eligibility?.license || !input.eligibility?.automatic) {
    return { ok: false, error: "Confirm both eligibility points to continue." }
  }

  const buyer = validPerson(input.buyer, "your")
  if (typeof buyer === "string") return { ok: false, error: buyer }

  const [cfg, cityStates, shared] = await Promise.all([getConfig(), getCityStates(), getSharedSettings()])

  let recipient: Person | null = null
  if (input.isGift) {
    if (!cfg.giftingEnabled) return { ok: false, error: "Gifting is not open right now." }
    const r = validPerson(input.recipient, "the recipient's")
    if (typeof r === "string") return { ok: false, error: r }
    recipient = r
  }

  if (cfg.bookingsPaused) return { ok: false, error: "Pre-registration is paused right now. Please try again later." }
  const state = cityStates[city.id]
  if (!state?.preregOpen) return { ok: false, error: `Pre-registration in ${city.name} is paused right now.` }
  const paused = carIds.filter((id) => state.pausedCars.includes(id))
  if (paused.length) return { ok: false, error: `${carNames(paused)} ${paused.length === 1 ? "is" : "are"} paused in ${city.name}. Remove ${paused.length === 1 ? "it" : "them"} to continue.` }

  const simulate = shared.paymentSimulation
  if (!simulate && !(shared.razorpayKeyId && shared.razorpayKeySecret)) {
    return { ok: false, error: "Payments are unavailable right now. Please try again shortly." }
  }

  // Light abuse guard: a few live holds per email at most.
  const live = await pool.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM sf_registrations
      WHERE lower(buyer_email) = $1 AND status = 'pending' AND hold_expires_at > now()`,
    [buyer.email],
  )
  if ((live.rows[0]?.n ?? 0) >= 3) {
    return { ok: false, error: "You already have spots on hold. Finish that payment, or try again in 30 minutes." }
  }

  const q = quote(carIds.length, cfg)
  const discountPerCar = Math.round((cfg.pricePerCar * cfg.discountPercent) / 100)
  const capacity = cfg.entriesPerCar + cfg.bufferPerCar
  const holdMs = cfg.holdMinutes * 60_000
  const regId = `SF-${randomCode(6)}`
  const payRef = `SFP-${Date.now().toString(36).toUpperCase()}-${randomCode(4)}`

  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`sf_city:${city.id}`])
    const taken = await client.query<{ car_slug: string; n: number }>(
      `SELECT e.car_slug, count(*)::int AS n
         FROM sf_entries e JOIN sf_registrations r ON r.id = e.registration_id
        WHERE e.city_slug = $1 AND ${SEAT_TAKEN_SQL}
        GROUP BY e.car_slug`,
      [city.id],
    )
    const takenBy = new Map(taken.rows.map((r) => [r.car_slug, r.n]))
    const full = carIds.filter((id) => (takenBy.get(id) ?? 0) >= capacity)
    if (full.length) {
      await client.query("ROLLBACK")
      return {
        ok: false,
        error: `${carNames(full)} ${full.length === 1 ? "is" : "are"} full in ${city.name}. Remove ${full.length === 1 ? "it" : "them"} to continue.`,
      }
    }

    await client.query(
      `INSERT INTO sf_registrations
         (id, city_slug, buyer_name, buyer_email, buyer_phone, is_gift, recipient_name, recipient_email,
          recipient_phone, notify_recipient, car_count, price_per_car, discount_per_car, prereg_per_car,
          total_amount, prereg_amount, balance_amount, status, hold_expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,'pending', now() + make_interval(secs => $18))`,
      [
        regId,
        city.id,
        buyer.name,
        buyer.email,
        buyer.phone,
        !!recipient,
        recipient?.name ?? null,
        recipient?.email ?? null,
        recipient?.phone ?? null,
        !!recipient && !!input.notifyRecipient,
        carIds.length,
        cfg.pricePerCar,
        discountPerCar,
        cfg.preRegPerCar,
        q.total,
        q.preReg,
        q.balance,
        holdMs / 1000,
      ],
    )
    for (const carId of carIds) {
      await client.query(
        `INSERT INTO sf_entries (registration_id, city_slug, car_slug, status) VALUES ($1, $2, $3, 'held')`,
        [regId, city.id, carId],
      )
    }
    await client.query(
      `INSERT INTO sf_payments (id, registration_id, kind, amount, gateway, status)
       VALUES ($1, $2, 'prereg', $3, $4, 'created')`,
      [payRef, regId, q.preReg, simulate ? "simulation" : "razorpay"],
    )
    await client.query("COMMIT")
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("[speedfest] createPreRegistration failed:", err)
    return { ok: false, error: "Something went wrong. Please try again." }
  } finally {
    client.release()
  }

  const callbackUrl = `${origin}/register/callback?ref=${encodeURIComponent(payRef)}`
  if (simulate) {
    return { ok: true, reference: payRef, redirectUrl: `${callbackUrl}&sim=1` }
  }

  const link = await razorpayCreateLink(
    { keyId: shared.razorpayKeyId, keySecret: shared.razorpayKeySecret },
    {
      reference: payRef,
      amountPaise: q.preReg * 100,
      callbackUrl,
      description: `Speedfest ${city.name} pre-registration, ${carIds.length} car${carIds.length === 1 ? "" : "s"} (${regId})`,
      // Razorpay needs at least 15 minutes; the link closes when the hold ends.
      expireBy: new Date(Date.now() + Math.max(holdMs, 16 * 60_000)),
      customer: buyer,
    },
  )
  if (!link.ok) {
    console.error("[speedfest] Razorpay link failed:", link.error)
    await pool
      .query(`UPDATE sf_registrations SET status = 'failed', updated_at = now() WHERE id = $1 AND status = 'pending'`, [regId])
      .catch(() => {})
    await pool.query(`UPDATE sf_payments SET status = 'failed', updated_at = now() WHERE id = $1`, [payRef]).catch(() => {})
    return { ok: false, error: "We could not start the payment. Please try again." }
  }
  await pool.query(`UPDATE sf_payments SET gateway_order_id = $2, updated_at = now() WHERE id = $1`, [payRef, link.linkId])
  return { ok: true, reference: payRef, redirectUrl: link.url }
}

// COINRUSH voucher codes use the game's own format: 12 characters, XXXX-XXXX-XXXX, no 0/O/1/I/L.
const VOUCHER_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"

function newVoucherCode(): { code: string; normalized: string } {
  let s = ""
  for (let i = 0; i < 12; i++) s += VOUCHER_ALPHABET[randomInt(VOUCHER_ALPHABET.length)]
  return { code: `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`, normalized: s }
}

/** Leaderboard name, same rule as the contest app: first name + last initial, max 20 characters. */
function playerName(name: string | null | undefined): string {
  const parts = (name ?? "").replace(/[^a-zA-Z0-9\s]/g, "").trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return "Member"
  if (parts.length === 1) return parts[0].slice(0, 20)
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}`.slice(0, 20)
}

/**
 * Marks a registration's held entries as paid and gives each one a COINRUSH voucher code.
 * Each code is also added to game_vouchers (the table the game checks codes against), as a
 * ₹1,000 tier voucher (voucher_type '1') so scores go to the existing leaderboard.
 * Without a payment id it takes the sign-up entries; with one, only the cars that payment
 * added in the members area. Run inside the caller's transaction.
 */
export async function issueGameCodes(
  client: Pick<PoolClient, "query">,
  regId: string,
  status: "prereg_paid" | "confirmed",
  paymentId: string | null = null,
): Promise<void> {
  const entries = await client.query<{ id: string }>(
    paymentId
      ? `SELECT id FROM sf_entries WHERE registration_id = $1 AND status = 'held' AND payment_id = $2 ORDER BY id`
      : `SELECT id FROM sf_entries WHERE registration_id = $1 AND status = 'held' AND payment_id IS NULL ORDER BY id`,
    paymentId ? [regId, paymentId] : [regId],
  )
  if (!entries.rows.length) return
  const reg = await client.query<{ buyer_name: string }>(`SELECT buyer_name FROM sf_registrations WHERE id = $1`, [regId])
  const name = playerName(reg.rows[0]?.buyer_name)
  const playerId = `u_${regId.toLowerCase()}`
  for (const e of entries.rows) {
    let code: string | null = null
    // Retry on the (very unlikely) clash of a random code. ON CONFLICT keeps the transaction usable.
    for (let attempt = 0; attempt < 5 && !code; attempt++) {
      const v = newVoucherCode()
      const ins = await client.query(
        `INSERT INTO game_vouchers (code, normalized_code, user_id, player_id, player_name, order_id, voucher_type, status)
         SELECT $1::text, $2::text, $3::text, $4::text, $5::text, $6::text, '1', 'active'
          WHERE NOT EXISTS (SELECT 1 FROM sf_entries WHERE game_code = $1::text)
         ON CONFLICT DO NOTHING`,
        [v.code, v.normalized, regId, playerId, name, paymentId ?? regId],
      )
      if ((ins.rowCount ?? 0) > 0) code = v.code
    }
    await client.query(`UPDATE sf_entries SET status = $3, game_code = $2, hold_expires_at = NULL WHERE id = $1`, [
      e.id,
      code,
      status,
    ])
  }
}

export type RegistrationView = {
  id: string
  cityId: string
  cityName: string
  buyerName: string
  buyerEmail: string
  isGift: boolean
  recipientName: string | null
  cars: { id: string; name: string; gameCode: string | null }[]
  total: number
  preReg: number
  balance: number
  status: string
  filled: number
}

export type PaymentKind = "prereg" | "balance" | "addon" | "franchise"

export type SettleResult = {
  state: "paid" | "pending" | "failed" | "unknown"
  registration: RegistrationView | null
  kind?: PaymentKind
}

/** What a balance or add-cars payment covers (sf_payments.detail). */
export type PaymentDetail = {
  cars?: string[]
  /** Add-cars only: the booking was already paid in full, so the new cars are paid in full too. */
  full?: boolean
  /** Payment link, so an open payment can be resumed instead of paying twice. */
  url?: string
}

async function loadRegistration(db: Pick<PoolClient, "query">, regId: string): Promise<RegistrationView | null> {
  const r = await db.query(
    `SELECT id, city_slug, buyer_name, buyer_email, is_gift, recipient_name, total_amount, prereg_amount,
            balance_amount, status FROM sf_registrations WHERE id = $1`,
    [regId],
  )
  const row = r.rows[0]
  if (!row) return null
  const entries = await db.query<{ car_slug: string; game_code: string | null }>(
    `SELECT car_slug, game_code FROM sf_entries
      WHERE registration_id = $1 AND NOT (status = 'held' AND payment_id IS NOT NULL) ORDER BY id`,
    [regId],
  )
  const filled = await db.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM sf_entries e JOIN sf_registrations r ON r.id = e.registration_id
      WHERE e.city_slug = $1 AND ${SEAT_TAKEN_SQL}`,
    [row.city_slug],
  )
  return {
    id: row.id,
    cityId: row.city_slug,
    cityName: getCity(row.city_slug)?.name ?? row.city_slug,
    buyerName: row.buyer_name,
    buyerEmail: row.buyer_email,
    isGift: row.is_gift,
    recipientName: row.recipient_name,
    cars: entries.rows.map((e) => ({
      id: e.car_slug,
      name: CARS.find((c) => c.id === e.car_slug)?.name ?? e.car_slug,
      gameCode: e.game_code,
    })),
    total: row.total_amount,
    preReg: row.prereg_amount,
    balance: row.balance_amount,
    status: row.status,
    filled: filled.rows[0]?.n ?? 0,
  }
}

/**
 * Confirm a payment with the gateway and, if captured, mark the registration paid and issue
 * game codes. Safe to call any number of times from the callback, the webhook or the
 * re-check job: only the first successful call changes anything or sends email.
 */
export type PaymentRow = {
  id: string
  registration_id: string | null
  franchise_id: string | null
  kind: string
  amount: number
  gateway: string
  gateway_order_id: string | null
  status: string
  detail: PaymentDetail | null
}

export type GatewayCheck = { state: "paid"; paidPaise: number; paymentId: string | null } | { state: "pending" } | { state: "failed" }

/** Asks the gateway (or the simulation switch) whether a payment went through. Changes nothing. */
export async function checkWithGateway(pay: PaymentRow, hint?: { paymentId?: string | null }): Promise<GatewayCheck> {
  const shared = await getSharedSettings()
  if (pay.gateway === "simulation") {
    // Only payments created while simulation was on can settle this way, and only while it still is.
    return shared.paymentSimulation ? { state: "paid", paidPaise: pay.amount * 100, paymentId: `SIM-${pay.id}` } : { state: "pending" }
  }
  if (!pay.gateway_order_id) return { state: "pending" }
  const v = await razorpayVerify(
    { keyId: shared.razorpayKeyId, keySecret: shared.razorpayKeySecret },
    pay.gateway_order_id,
    { paymentId: hint?.paymentId ?? null, reference: pay.id },
  )
  if (v.state === "paid") {
    if (v.amountPaise < pay.amount * 100) {
      console.error("[speedfest] amount mismatch", { reference: pay.id, expected: pay.amount * 100, got: v.amountPaise })
      return { state: "pending" }
    }
    return { state: "paid", paidPaise: v.amountPaise, paymentId: v.paymentId ?? hint?.paymentId ?? null }
  }
  return v.state === "failed" ? { state: "failed" } : { state: "pending" }
}

export async function settlePayment(reference: string, hint?: { paymentId?: string | null }): Promise<SettleResult> {
  const p = await pool.query<PaymentRow>(
    `SELECT id, registration_id, franchise_id, kind, amount, gateway, gateway_order_id, status, detail FROM sf_payments WHERE id = $1`,
    [reference],
  )
  const pay = p.rows[0]
  if (pay?.kind === "franchise") {
    const { settleFranchisePayment } = await import("./franchise")
    return settleFranchisePayment(pay, hint)
  }
  if (!pay || !pay.registration_id || !["prereg", "balance", "addon"].includes(pay.kind)) {
    return { state: "unknown", registration: null }
  }
  const kind = pay.kind as PaymentKind

  if (pay.status === "paid") {
    return { state: "paid", kind, registration: await loadRegistration(pool, pay.registration_id) }
  }

  let paid = false
  let paidPaise = 0
  let paymentId: string | null = null
  const check = await checkWithGateway(pay, hint)
  if (check.state === "paid") {
    paid = true
    paidPaise = check.paidPaise
    paymentId = check.paymentId
  } else if (check.state === "failed") {
    await pool.query(`UPDATE sf_payments SET status = 'failed', updated_at = now() WHERE id = $1 AND status = 'created'`, [reference])
    if (kind === "prereg") {
      await pool.query(
        `UPDATE sf_registrations SET status = 'failed', updated_at = now() WHERE id = $1 AND status = 'pending'`,
        [pay.registration_id],
      )
    } else if (kind === "addon") {
      // Free the seats the add-cars payment was holding.
      await pool.query(`DELETE FROM sf_entries WHERE payment_id = $1 AND status = 'held'`, [reference])
    }
    return { state: "failed", kind, registration: await loadRegistration(pool, pay.registration_id) }
  }

  if (!paid) return { state: "pending", kind, registration: await loadRegistration(pool, pay.registration_id) }

  const client = await pool.connect()
  let firstSettle = false
  try {
    await client.query("BEGIN")
    const locked = await client.query<{ status: string }>(`SELECT status FROM sf_payments WHERE id = $1 FOR UPDATE`, [reference])
    if (locked.rows[0]?.status !== "paid") {
      firstSettle = true
      await client.query(
        `UPDATE sf_payments SET status = 'paid', amount_paid = $2, gateway_payment_id = $3, paid_at = now(), updated_at = now()
          WHERE id = $1`,
        [reference, Math.round(paidPaise / 100), paymentId],
      )
      if (kind === "prereg") {
        // Money was taken, so the registration is paid even if its hold had lapsed or a link error marked it failed.
        await client.query(
          `UPDATE sf_registrations SET status = 'paid', paid_at = now(), updated_at = now() WHERE id = $1`,
          [pay.registration_id],
        )
        await issueGameCodes(client, pay.registration_id, "prereg_paid")
      } else if (kind === "balance") {
        await applyBalance(client, pay.registration_id, pay.detail)
      } else {
        await applyAddedCars(client, pay.registration_id, reference, pay.detail)
      }
    }
    await client.query("COMMIT")
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("[speedfest] settle failed:", err)
    return { state: "pending", kind, registration: await loadRegistration(pool, pay.registration_id) }
  } finally {
    client.release()
  }

  const view = await loadRegistration(pool, pay.registration_id)
  if (firstSettle && view) {
    const send =
      kind === "prereg"
        ? sendConfirmationEmails(view.id)
        : kind === "balance"
          ? sendBalanceEmails(view.id, Math.round(paidPaise / 100))
          : sendAddedCarsEmails(view.id, pay.detail?.cars ?? [], Math.round(paidPaise / 100))
    await send.catch((err) => console.error(`[speedfest] ${kind} emails failed:`, err))
    if (kind !== "balance") {
      // New paid entries: the city may just have filled, so the second payment falls due.
      await checkCityFull(view.cityId).catch((err) => console.error("[speedfest] city-full check failed:", err))
    }
  }
  return { state: "paid", kind, registration: view }
}

/** Second payment: the booking is paid in full and its seats are confirmed. In the settle transaction. */
async function applyBalance(client: Pick<PoolClient, "query">, regId: string, detail: PaymentDetail | null) {
  const r = await client.query<{ status: string; balance_paid_at: Date | null }>(
    `SELECT status, balance_paid_at FROM sf_registrations WHERE id = $1 FOR UPDATE`,
    [regId],
  )
  const row = r.rows[0]
  if (!row) return
  if (row.balance_paid_at) {
    console.error("[speedfest] second payment received twice; refund one in Razorpay", { regId })
    return
  }
  if (row.status !== "paid") console.error("[speedfest] second payment on a booking that is not paid", { regId, status: row.status })
  await client.query(`UPDATE sf_registrations SET balance_paid_at = now(), updated_at = now() WHERE id = $1`, [regId])
  const cars = detail?.cars?.length ? detail.cars : null
  await client.query(
    cars
      ? `UPDATE sf_entries SET status = 'confirmed' WHERE registration_id = $1 AND status = 'prereg_paid' AND car_slug = ANY($2::text[])`
      : `UPDATE sf_entries SET status = 'confirmed' WHERE registration_id = $1 AND status = 'prereg_paid'`,
    cars ? [regId, cars] : [regId],
  )
}

/**
 * Cars added in the members area: claim (or, if the hold was cleared, re-create) the held
 * entries, issue their game codes and add them to the booking's totals. In the settle transaction.
 */
async function applyAddedCars(client: Pick<PoolClient, "query">, regId: string, reference: string, detail: PaymentDetail | null) {
  const r = await client.query<{
    status: string
    city_slug: string
    price_per_car: number
    discount_per_car: number
    prereg_per_car: number
  }>(`SELECT status, city_slug, price_per_car, discount_per_car, prereg_per_car FROM sf_registrations WHERE id = $1 FOR UPDATE`, [regId])
  const reg = r.rows[0]
  if (!reg) return
  if (reg.status !== "paid") {
    console.error("[speedfest] add-cars payment on a booking that is not paid; refund it in Razorpay", { regId, reference })
    return
  }
  let applied = 0
  for (const car of detail?.cars ?? []) {
    if (!CARS.some((c) => c.id === car)) continue
    const e = await client.query<{ id: string; status: string }>(
      `SELECT id, status FROM sf_entries WHERE registration_id = $1 AND car_slug = $2`,
      [regId, car],
    )
    const entry = e.rows[0]
    if (!entry) {
      await client.query(
        `INSERT INTO sf_entries (registration_id, city_slug, car_slug, status, added_later, payment_id) VALUES ($1, $2, $3, 'held', true, $4)`,
        [regId, reg.city_slug, car, reference],
      )
      applied++
    } else if (entry.status === "held") {
      await client.query(`UPDATE sf_entries SET payment_id = $2, added_later = true WHERE id = $1`, [entry.id, reference])
      applied++
    } else {
      console.error("[speedfest] add-cars payment for a car already in the booking; refund it in Razorpay", { regId, car, reference })
    }
  }
  if (!applied) return
  await issueGameCodes(client, regId, detail?.full ? "confirmed" : "prereg_paid", reference)
  const net = reg.price_per_car - reg.discount_per_car
  await client.query(
    `UPDATE sf_registrations
        SET car_count = car_count + $2, total_amount = total_amount + $3, prereg_amount = prereg_amount + $4,
            balance_amount = balance_amount + $5, updated_at = now()
      WHERE id = $1`,
    [regId, applied, applied * net, applied * reg.prereg_per_car, applied * Math.max(0, net - reg.prereg_per_car)],
  )
}

/**
 * Buyer (and gift recipient) confirmation, plus the admin alert. The first send is claimed
 * so a parallel settle never emails twice; `resend` (from the admin) skips the claim and
 * the admin alert.
 */
export async function sendConfirmationEmails(regId: string, opts: { resend?: boolean } = {}): Promise<boolean> {
  if (!opts.resend) {
    const claim = await pool.query(
      `UPDATE sf_registrations SET confirmation_sent_at = now() WHERE id = $1 AND confirmation_sent_at IS NULL RETURNING id`,
      [regId],
    )
    if (!claim.rowCount) return false
  }
  const full = await pool.query(`SELECT * FROM sf_registrations WHERE id = $1`, [regId])
  const r = full.rows[0]
  const view = await loadRegistration(pool, regId)
  if (!r || !view) return false
  const cfg = await getConfig()
  const cars = view.cars.map((c) => c.name)
  const codes = view.cars.map((c) => `${c.name}: ${c.gameCode ?? "(issued shortly)"}`).join("\n")
  const carLine = carNames(view.cars.map((c) => c.id))
  const driver = view.isGift ? (view.recipientName ?? "your recipient") : "you"

  const fullyPaid = Boolean(r.balance_paid_at)
  const discountPct = r.price_per_car > 0 ? Math.round((r.discount_per_car / r.price_per_car) * 100) : 0
  const buyerBody = [
    `Hi ${r.buyer_name},`,
    "",
    fullyPaid
      ? `You are on the grid. We received ${inr(r.total_amount)} and your seats in ${view.cityName} are confirmed for the ${carLine}${view.isGift ? `, as a gift for ${r.recipient_name}` : ""}.`
      : `You are on the grid. We received ${inr(r.prereg_amount)} and your spot in ${view.cityName} is held for the ${carLine}${view.isGift ? `, as a gift for ${r.recipient_name}` : ""}.`,
    "",
    `Reference: ${view.id}`,
    `Cars: ${cars.length} (${DRIVE.lapsPerCar} laps, ${KM_PER_CAR} km in each)`,
    `Total price: ${inr(r.total_amount)} including GST${discountPct > 0 ? `, after the ${discountPct}% Early Bird Discount` : ""}`,
    ...(fullyPaid
      ? [`Paid: ${inr(r.total_amount)}. Nothing more to pay.`]
      : [
          `Paid today: ${inr(r.prereg_amount)}`,
          `Balance: ${inr(r.balance_amount)}, due only when ${view.cityName} fills its ${cfg.entriesPerCar * CARS.length} entries. We will email you when it does.`,
          "Nothing to pay on event day.",
        ]),
    "",
    "Your COINRUSH game codes (1 per car):",
    codes,
    "Play at https://game.turboridesupercars.com. The top 10 scorers each win an iPhone 18 Pro Max.",
    "",
    ...(fullyPaid
      ? []
      : [
          `If ${view.cityName} does not fill all its entries within ${cfg.daysToFill} days, you get a full refund, or you can move to another city.`,
          "",
        ]),
    `Questions? Reply to this email or WhatsApp us on +91 8951806104.`,
    "",
    "Team Turboride",
  ].join("\n")
  const info = await loadRegInfo(regId)
  const vars = info ? { ...regVars(info), entries_left: String(await entriesLeft(info.cityId)) } : {}
  // Paid in full at sign-up (added by hand with the second payment): the default copy says the
  // balance is still due, so these keep the full-payment wording.
  const buyerSent =
    fullyPaid || !info
      ? await sendEmail({
          to: r.buyer_email,
          subject: `You are on the grid: Speedfest ${view.cityName} (${view.id})`,
          body: buyerBody,
        })
      : await sendTemplate("signup", r.buyer_email, vars, { force: opts.resend })

  if (r.is_gift && r.notify_recipient && r.recipient_email && info) {
    await sendTemplate("gift", r.recipient_email, vars, { force: opts.resend })
  }

  if (opts.resend) return buyerSent.ok
  const alertAdmin = await getAlertAdmin()
  if (alertAdmin && !alertAdmin.notifyOnBooking) return buyerSent.ok
  const adminEmail = alertAdmin?.email || (await getAdminEmail())
  await sendEmail({
    to: adminEmail,
    subject: `New Speedfest pre-registration: ${view.cityName}, ${cars.length} car${cars.length === 1 ? "" : "s"} (${view.id})`,
    body: [
      `Reference: ${view.id}`,
      `City: ${view.cityName} (${view.filled} entries filled)`,
      `Buyer: ${r.buyer_name}, ${r.buyer_email}, +91 ${r.buyer_phone}`,
      view.isGift ? `Gift for: ${r.recipient_name}, ${r.recipient_email}, +91 ${r.recipient_phone}` : "Driving: buyer",
      `Cars: ${carLine}`,
      fullyPaid
        ? `Paid in full: ${inr(r.total_amount)}`
        : `Paid today: ${inr(r.prereg_amount)} · Balance later: ${inr(r.balance_amount)} · Total: ${inr(r.total_amount)}`,
      `Driver: ${driver}`,
      r.added_by_admin ? "Added by hand in the admin." : "",
    ]
      .filter(Boolean)
      .join("\n"),
  })
  return buyerSent.ok
}

/** Safety net: re-check recent unconfirmed payments with the gateway. */
export async function reconcilePayments(): Promise<{ checked: number; settled: string[] }> {
  const res = await pool.query<{ id: string }>(
    `SELECT id FROM sf_payments
      WHERE status = 'created' AND gateway = 'razorpay' AND gateway_order_id IS NOT NULL
        AND created_at < now() - interval '2 minutes'
        AND created_at > now() - interval '48 hours'
      ORDER BY created_at DESC LIMIT 50`,
  )
  const settled: string[] = []
  for (const row of res.rows) {
    try {
      const r = await settlePayment(row.id)
      if (r.state === "paid") settled.push(row.id)
    } catch (err) {
      console.error("[speedfest] reconcile error", row.id, err)
    }
  }
  return { checked: res.rows.length, settled }
}

let lastBackgroundCheck = 0

/**
 * Called after page renders (via next/server `after`), at most every 2 minutes per server
 * instance, so a paid-but-unconfirmed order is picked up even without the webhook.
 */
export async function reconcileInBackground(): Promise<void> {
  const now = Date.now()
  if (now - lastBackgroundCheck < 120_000) return
  lastBackgroundCheck = now
  try {
    const r = await reconcilePayments()
    if (r.settled.length) console.log("[speedfest] background re-check confirmed:", r.settled.join(", "))
  } catch (err) {
    console.error("[speedfest] background re-check failed:", err)
  }
}
