import "server-only"
import { pool } from "@/lib/db"
import { getAlertAdmin } from "./admin/auth"
import { CARS, CONTACT, carNames, getCar, getCity, inr } from "./catalog"
import { getConfig } from "./config"
import { getAdminEmail, sendEmail } from "./email"

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://speedfest.turboridesupercars.com"
export const MEMBERS_URL = `${SITE_URL}/members`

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
}

async function loadReg(regId: string) {
  const r = await pool.query<RegRow>(
    `SELECT id, city_slug, buyer_name, buyer_email, buyer_phone, total_amount, balance_amount, balance_paid_at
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
  const { reg, entries, cityName, firstName } = d
  const cars = carNames(entries.map((e) => e.car_slug))
  await sendEmail({
    to: reg.buyer_email,
    subject: `Second payment received: your Speedfest seats in ${cityName} are confirmed (${reg.id})`,
    body: [
      `Hi ${firstName},`,
      "",
      `We received your second payment of ${inr(amountPaid)}. You have paid ${inr(reg.total_amount)} in full, and your seats in ${cityName} are confirmed for the ${cars}.`,
      "",
      `Next: pick your date and session for each car in the members area. If the dates for ${cityName} are not announced yet, we will email you as soon as they are.`,
      MEMBERS_URL,
      "",
      "Nothing to pay on event day.",
      "",
      ...SIGN_OFF,
    ].join("\n"),
  })
  await alertAdmin(`Second payment: ${cityName}, ${entries.length} car${entries.length === 1 ? "" : "s"} (${reg.id})`, [
    `Reference: ${reg.id}`,
    `Buyer: ${reg.buyer_name}, ${reg.buyer_email}, +91 ${reg.buyer_phone}`,
    `Cars: ${cars}`,
    `Second payment: ${inr(amountPaid)} · Paid in full: ${inr(reg.total_amount)}`,
  ])
}

/** After cars are added in the members area: the new game codes and what is left to pay. */
export async function sendAddedCarsEmails(regId: string, addedIds: string[], amountPaid: number): Promise<void> {
  const d = await loadReg(regId)
  if (!d) return
  const { reg, entries, cityName, firstName } = d
  const added = entries.filter((e) => addedIds.includes(e.car_slug))
  const cfg = await getConfig()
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
      reg.balance_paid_at
        ? "You have paid in full. Pick a session for each new car in the members area."
        : `Second payment: ${inr(reg.balance_amount)}, due when ${cityName} fills its ${cfg.entriesPerCar * CARS.length} entries.`,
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

export async function sendLoginCodeEmail(to: string, code: string, minutes: number): Promise<boolean> {
  const r = await sendEmail({
    to,
    subject: `${code} is your Speedfest login code`,
    body: [
      `Your login code for the Speedfest members area is ${code}.`,
      "",
      `It works for ${minutes} minutes. Do not share it with anyone.`,
      "",
      "If you did not ask for this code, you can ignore this email.",
      "",
      "Team Turboride",
    ].join("\n"),
  })
  return r.ok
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
