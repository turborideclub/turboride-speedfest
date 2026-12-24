import "server-only"
import { pool } from "@/lib/db"
import { getAlertAdmin } from "./admin/auth"
import { CONTACT, carNames, getCar, getCity, inr } from "./catalog"
import { getAdminEmail, sendEmail } from "./email"
import { loadRegInfo, regVars } from "./emails/automations"
import { sendTemplate } from "./emails/send"
import { eventDayNote } from "./emails/templates"
import { MEMBERS_URL, SITE_URL } from "./urls"

export { MEMBERS_URL, SITE_URL }

const SIGN_OFF = [`Questions? Reply to this email or WhatsApp us on ${CONTACT.phoneLabel}.`, "", "Team Turboride"]

type RegRow = {
  id: string
  city_slug: string
  buyer_name: string
  buyer_email: string
  buyer_phone: string
  total_amount: number
  balance_amount: number
  balance_paid_at: Date | null
  event_day_amount: number
  event_day_paid_at: Date | null
}

async function loadReg(regId: string) {
  const r = await pool.query<RegRow>(
    `SELECT id, city_slug, buyer_name, buyer_email, buyer_phone, total_amount, balance_amount, balance_paid_at,
            event_day_amount, event_day_paid_at
       FROM sf_registrations WHERE id = $1`,
    [regId],
  )
  const reg = r.rows[0]
  if (!reg) return null
  const e = await pool.query<{ car_slug: string; game_code: string | null }>(
    `SELECT car_slug, game_code FROM sf_entries WHERE registration_id = $1 AND status IN ('prereg_paid', 'confirmed') ORDER BY id`,
    [regId],
  )
  return { reg, entries: e.rows, cityName: getCity(reg.city_slug)?.name ?? reg.city_slug, firstName: reg.buyer_name.split(" ")[0] }
}

async function alertAdmin(subject: string, lines: string[]) {
  const admin = await getAlertAdmin()
  if (admin && !admin.notifyOnBooking) return
  await sendEmail({ to: admin?.email || (await getAdminEmail()), subject, body: lines.filter(Boolean).join("\n") })
}

/** After the second payment: seats confirmed, next step is picking a session. */
export async function sendBalanceEmails(regId: string, amountPaid: number): Promise<void> {
  const d = await loadReg(regId)
  if (!d) return
  const { reg, entries, cityName } = d
  const cars = carNames(entries.map((e) => e.car_slug))
  const eventDayLeft = reg.event_day_paid_at ? 0 : reg.event_day_amount
  const info = await loadRegInfo(regId)
  if (info) {
    await sendTemplate("second-received", reg.buyer_email, { ...regVars(info), balance_amount: inr(amountPaid), total_amount: inr(reg.total_amount) })
  }
  await alertAdmin(`Second payment: ${cityName}, ${entries.length} car${entries.length === 1 ? "" : "s"} (${reg.id})`, [
    `Reference: ${reg.id}`,
    `Buyer: ${reg.buyer_name}, ${reg.buyer_email}, +91 ${reg.buyer_phone}`,
    `Cars: ${cars}`,
    `Second payment: ${inr(amountPaid)} · On event day: ${inr(eventDayLeft)} · Total: ${inr(reg.total_amount)}`,
  ])
}

/** After cars are added in the members area: the new game codes and what is left to pay. */
export async function sendAddedCarsEmails(regId: string, addedIds: string[], amountPaid: number): Promise<void> {
  const d = await loadReg(regId)
  if (!d) return
  const { reg, entries, cityName, firstName } = d
  const added = entries.filter((e) => addedIds.includes(e.car_slug))
  const info = await loadRegInfo(regId)
  if (info && !reg.balance_paid_at) {
    await sendTemplate("cars-added", reg.buyer_email, {
      ...regVars(info),
      added_cars: carNames(added.map((e) => e.car_slug)),
      all_cars: carNames(entries.map((e) => e.car_slug)),
      added_paid_amount: inr(amountPaid),
      new_balance_amount: inr(reg.balance_amount),
    })
  } else {
    // Second payment already done: the new cars' share of it is paid too, so the default copy does not fit.
    await sendEmail({
      to: reg.buyer_email,
      subject: `${added.length === 1 ? "Car" : "Cars"} added to your Speedfest booking (${reg.id})`,
      body: [
        `Hi ${firstName},`,
        "",
        `We received ${inr(amountPaid)} and added the ${carNames(added.map((e) => e.car_slug))} to your booking in ${cityName}.`,
        "",
        `Your cars now: ${carNames(entries.map((e) => e.car_slug))}.`,
        `Total price: ${inr(reg.total_amount)} including GST.`,
        eventDayNote(reg.event_day_amount, Boolean(reg.event_day_paid_at)),
        "Your seats are confirmed. Pick a session for each new car in the members area.",
        "",
        `Your new COINRUSH game code${added.length === 1 ? "" : "s"}:`,
        ...added.map((e) => `${getCar(e.car_slug)?.name ?? e.car_slug}: ${e.game_code ?? "(issued shortly)"}`),
        `Play at ${CONTACT.gameUrl}.`,
        "",
        `Members area: ${MEMBERS_URL}`,
        "",
        ...SIGN_OFF,
      ].join("\n"),
    })
  }
  await alertAdmin(`Cars added: ${cityName}, ${added.length} car${added.length === 1 ? "" : "s"} (${reg.id})`, [
    `Reference: ${reg.id}`,
    `Buyer: ${reg.buyer_name}, ${reg.buyer_email}, +91 ${reg.buyer_phone}`,
    `Added: ${carNames(added.map((e) => e.car_slug))} · Paid ${inr(amountPaid)}`,
    `Cars now: ${carNames(entries.map((e) => e.car_slug))}`,
  ])
}

/** After a session is picked or changed. */
export async function sendDriveBookedEmail(input: {
  to: string
  name: string
  regId: string
  cityName: string
  carName: string
  when: string
  locationUrl: string | null
  changed: boolean
}): Promise<void> {
  await sendEmail({
    to: input.to,
    subject: `${input.changed ? "Session changed" : "Session booked"}: ${input.carName}, ${input.when}`,
    body: [
      `Hi ${input.name.split(" ")[0]},`,
      "",
      `Your ${input.carName} drive in ${input.cityName} is ${input.changed ? "now booked" : "booked"} for ${input.when}.`,
      ...(input.locationUrl ? ["", `Location: ${input.locationUrl}`] : []),
      "",
      `You can see or change your sessions in the members area: ${MEMBERS_URL}`,
      `Reference: ${input.regId}`,
      "",
      ...SIGN_OFF,
    ].join("\n"),
  })
}

export async function sendLoginCodeEmail(to: string, code: string, _minutes: number): Promise<boolean> {
  const r = await pool.query<{ buyer_name: string }>(
    `SELECT buyer_name FROM sf_registrations WHERE lower(buyer_email) = $1 AND status IN ('paid', 'refunded') ORDER BY paid_at DESC NULLS LAST LIMIT 1`,
    [to.toLowerCase()],
  )
  const first = (r.rows[0]?.buyer_name ?? "").split(" ")[0] || "there"
  const sent = await sendTemplate("login-code", to, { first_name: first, login_code: code })
  return sent.ok
}

/** Someone asked for a code with an email that has no booking: tell them, without saying so on the site. */
export async function sendNoBookingEmail(to: string): Promise<void> {
  await sendEmail({
    to,
    subject: "Speedfest members area: no booking found for this email",
    body: [
      "Someone, probably you, asked to log in to the Turboride Speedfest members area with this email.",
      "",
      "We could not find a paid pre-registration for it. If you booked with another email, log in with that one.",
      "",
      `Not pre-registered yet? Hold your spot: ${SITE_URL}/#register`,
      "",
      "If you did not ask for this, you can ignore this email.",
      "",
      ...SIGN_OFF,
    ].join("\n"),
  })
}
