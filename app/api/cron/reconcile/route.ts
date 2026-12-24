import { NextResponse, type NextRequest } from "next/server"
import { getAlertAdmin } from "@/lib/speedfest/admin/auth"
import { dailySummary } from "@/lib/speedfest/admin/stats"
import { inr } from "@/lib/speedfest/catalog"
import { sendEmail } from "@/lib/speedfest/email"
import { queueDailyReminders } from "@/lib/speedfest/emails/automations"
import { drainOutbox } from "@/lib/speedfest/emails/send"
import { reconcilePayments } from "@/lib/speedfest/registrations"

export const maxDuration = 300

/**
 * Daily job (Vercel Cron, 9:00 am India time) with CRON_SECRET: re-checks unconfirmed
 * payments with Razorpay, emails the admin yesterday's summary (if it is on and there were new pre-registrations),
 * queues the second payment and event reminders, and sends what is waiting in the email outbox.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }
  const result = await reconcilePayments()

  let summary: "sent" | "off" | "none" | "failed" = "off"
  try {
    const admin = await getAlertAdmin()
    if (admin?.dailySummary) {
      const s = await dailySummary()
      if (s.newBookings === 0) {
        summary = "none"
      } else {
        const day = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(
          new Date(`${s.date}T00:00:00Z`),
        )
        const sent = await sendEmail({
          to: admin.email,
          subject: `Speedfest daily summary: ${s.newBookings} pre-registration${s.newBookings === 1 ? "" : "s"} on ${day}`,
          body: [
            `Hi ${admin.name.split(" ")[0]},`,
            "",
            `Here is ${day}:`,
            "",
            `New pre-registrations: ${s.newBookings} (${s.newEntries} car entr${s.newEntries === 1 ? "y" : "ies"})`,
            `Collected: ${inr(s.collected)}`,
            `Refunds marked: ${s.refunds}${s.refunds ? ` (${inr(s.refunded)})` : ""}`,
            "",
            `Full details: ${process.env.NEXT_PUBLIC_SITE_URL || "https://speedfest.turboridesupercars.com"}/admin`,
            "",
            "You get this because the daily summary is on in Settings, Admin profile.",
          ].join("\n"),
        })
        summary = sent.ok ? "sent" : "failed"
      }
    }
  } catch (err) {
    console.error("[speedfest] daily summary failed:", err)
    summary = "failed"
  }
  let reminders = { secondReminders: 0, eventReminders: 0 }
  try {
    reminders = await queueDailyReminders()
  } catch (err) {
    console.error("[speedfest] reminders failed:", err)
  }
  const outbox = await drainOutbox(180_000)
  return NextResponse.json({ ok: true, ...result, summary, ...reminders, outbox })
}
