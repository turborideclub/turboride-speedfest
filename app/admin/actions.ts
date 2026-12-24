"use server"

import { refresh } from "next/cache"
import { redirect } from "next/navigation"
import { pool } from "@/lib/db"
import {
  MIN_PASSWORD,
  createResetToken,
  getAdmin,
  logAdmin,
  login,
  logout,
  resetPassword,
  type Admin,
} from "@/lib/speedfest/admin/auth"
import {
  addManualBooking,
  getBooking,
  markEventDayPaid,
  markRefunded,
  moveBooking,
  resendConfirmation,
  type ActionResult,
  type BookingDetail,
  type ManualBookingInput,
} from "@/lib/speedfest/admin/bookings"
import {
  saveCitySchedule,
  saveGlobalControls,
  saveProfile,
  saveWorkingDay,
  type GlobalControlsInput,
  type SaveResult,
} from "@/lib/speedfest/admin/settings"
import { sendEmail } from "@/lib/speedfest/email"
import { announceCity } from "@/lib/speedfest/emails/automations"
import {
  restoreTemplate,
  saveTemplate,
  sendBulk,
  sendBulkTest,
  sendTemplateTest,
  type BulkInput,
} from "@/lib/speedfest/emails/admin"
import { decideFranchise } from "@/lib/speedfest/franchise"
import { getOrigin } from "@/lib/speedfest/origin"
import type { WorkingDay } from "@/lib/speedfest/schedule"

/** Only same-site admin paths are allowed after log-in. */
function safeNext(next: unknown): string {
  const s = typeof next === "string" ? next : ""
  return /^\/admin(\/[a-z0-9-]+)*(\?[^#]*)?$/.test(s) && !s.startsWith("/admin/login") && !s.startsWith("/admin/reset") ? s : "/admin"
}

export type FormState = { ok: boolean; message: string } | null

export async function loginAction(_prev: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "")
  const password = String(form.get("password") ?? "")
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return { ok: false, message: "Enter a valid email address." }
  if (!password) return { ok: false, message: "Enter your password." }
  let result
  try {
    result = await login(email, password)
  } catch (err) {
    console.error("[speedfest] login error:", err)
    return { ok: false, message: "Log-in is unavailable right now. Please try again." }
  }
  if (!result.ok) return { ok: false, message: result.error }
  redirect(safeNext(form.get("next")))
}

export async function logoutAction(): Promise<void> {
  await logout()
  redirect("/admin/login")
}

export async function requestResetAction(_prev: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, message: "Enter a valid email address." }
  const done: FormState = { ok: true, message: `If an admin account uses ${email}, a reset link is on its way.` }
  try {
    const t = await createResetToken(email)
    if (t) {
      const link = `${await getOrigin()}/admin/reset?token=${encodeURIComponent(t.token)}`
      await sendEmail({
        to: t.email,
        subject: "Reset your Speedfest admin password",
        body: [
          "Hi,",
          "",
          "Use this link to set a new password for the Speedfest admin. It works once, for 1 hour.",
          "",
          link,
          "",
          "If you did not ask for this, ignore this email. Your password stays the same.",
          "",
          "Team Turboride",
        ].join("\n"),
      })
    }
  } catch (err) {
    console.error("[speedfest] reset request failed:", err)
  }
  return done
}

export async function resetPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const token = String(form.get("token") ?? "")
  const password = String(form.get("password") ?? "")
  const confirm = String(form.get("confirm") ?? "")
  if (password.length < MIN_PASSWORD) return { ok: false, message: `Use at least ${MIN_PASSWORD} characters.` }
  if (password !== confirm) return { ok: false, message: "The two passwords do not match." }
  const ok = await resetPassword(token, password).catch(() => false)
  if (!ok) return { ok: false, message: "This reset link has expired or was already used. Ask for a new one." }
  return { ok: true, message: "Your password is set. Log in with it now." }
}

// ---- Bookings ----

export async function getBookingAction(id: string): Promise<BookingDetail | null> {
  if (!(await getAdmin())) return null
  return getBooking(String(id))
}

type Result = ActionResult | SaveResult

/** Runs an admin change: checks the session first, then refreshes the page on success. */
async function guarded<T extends Result>(fn: (admin: Admin) => Promise<T>): Promise<T | { ok: false; error: string }> {
  const admin = await getAdmin()
  if (!admin) return { ok: false, error: "Your session has ended. Log in again." }
  try {
    const r = await fn(admin)
    if (r.ok) refresh()
    return r
  } catch (err) {
    console.error("[speedfest] admin action failed:", err)
    return { ok: false, error: "Something went wrong. Please try again." }
  }
}

export async function refundAction(id: string, emailBuyer: boolean) {
  return guarded((admin) => markRefunded(admin, String(id), !!emailBuyer))
}

export async function eventDayPaidAction(id: string, reference: string) {
  return guarded((admin) => markEventDayPaid(admin, String(id), String(reference ?? "")))
}

export async function moveAction(id: string, toCity: string) {
  return guarded((admin) => moveBooking(admin, String(id), String(toCity)))
}

export async function resendAction(id: string) {
  return guarded((admin) => resendConfirmation(admin, String(id)))
}

export async function addBookingAction(input: ManualBookingInput) {
  return guarded((admin) =>
    addManualBooking(admin, {
      name: String(input?.name ?? ""),
      email: String(input?.email ?? ""),
      phone: String(input?.phone ?? ""),
      city: String(input?.city ?? ""),
      cars: Array.isArray(input?.cars) ? input.cars.map(String) : [],
      payment: input?.payment === "full" ? "full" : "prereg",
      reference: String(input?.reference ?? ""),
      combo: input?.combo
        ? { laps: Number(input.combo.laps), coupon: input.combo.coupon === true, payForOne: input.combo.payForOne === true }
        : undefined,
    }),
  )
}

// ---- Settings ----

export async function saveGlobalAction(input: GlobalControlsInput) {
  return guarded((admin) => saveGlobalControls(admin, input))
}

export async function saveScheduleAction(input: { city: string; dates: string[]; locationUrl: string; showLocation: boolean; venue: string }) {
  return guarded((admin) => saveCitySchedule(admin, input))
}

export async function saveWorkingDayAction(input: WorkingDay) {
  return guarded((admin) => saveWorkingDay(admin, input))
}

export async function saveProfileAction(input: {
  name: string
  email: string
  mobile: string
  notifyOnBooking: boolean
  dailySummary: boolean
  password: string
  confirm: string
}) {
  return guarded((admin) => saveProfile(admin, input))
}

// ---- Messages ----

export async function markMessageAction(id: number, read: boolean) {
  return guarded(async () => {
    await pool.query(`UPDATE sf_contact_messages SET read_at = ${read ? "now()" : "NULL"} WHERE id = $1`, [Number(id)])
    return { ok: true as const, message: read ? "Marked as read." : "Marked as unread." }
  })
}

// ---- Franchise ----

export async function decideFranchiseAction(id: string, decision: "approved" | "rejected") {
  return guarded((admin) => decideFranchise(admin, String(id), decision === "approved" ? "approved" : "rejected"))
}

// ---- Email automation ----

export async function saveTemplateAction(id: string, input: { enabled: boolean; subject: string; body: string; delayDays: number | null }) {
  return guarded((admin) =>
    saveTemplate(admin, String(id), {
      enabled: input?.enabled === true,
      subject: String(input?.subject ?? ""),
      body: String(input?.body ?? ""),
      delayDays: input?.delayDays == null ? null : Number(input.delayDays),
    }),
  )
}

export async function restoreTemplateAction(id: string) {
  return guarded((admin) => restoreTemplate(admin, String(id)))
}

export async function testTemplateAction(id: string, subject: string, body: string) {
  const admin = await getAdmin()
  if (!admin) return { ok: false as const, error: "Your session has ended. Log in again." }
  return sendTemplateTest(admin, String(id), String(subject ?? ""), String(body ?? ""))
}

function cleanBulkInput(input: BulkInput): BulkInput {
  return {
    subject: String(input?.subject ?? ""),
    body: String(input?.body ?? ""),
    audience: String(input?.audience ?? ""),
    cities: Array.isArray(input?.cities) ? input.cities.map(String) : [],
  }
}

export async function sendBulkAction(input: BulkInput) {
  return guarded((admin) => sendBulk(admin, cleanBulkInput(input)))
}

export async function testBulkAction(input: BulkInput) {
  const admin = await getAdmin()
  if (!admin) return { ok: false as const, error: "Your session has ended. Log in again." }
  return sendBulkTest(admin, cleanBulkInput(input))
}

export async function announceCityAction(city: string) {
  return guarded(async (admin) => {
    const r = await announceCity(String(city))
    if (r.ok) await logAdmin(admin.email, "announce_city", null, { city: String(city) })
    return r
  })
}
