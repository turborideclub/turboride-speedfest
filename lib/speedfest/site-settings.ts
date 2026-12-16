import "server-only"
import { pool } from "@/lib/db"

/**
 * Payment and email credentials are shared with book.turboridesupercars.com: same Razorpay
 * account and same MSG91 SMTP. We only READ the booking app's site_settings rows; the
 * booking admin stays the one place to change them.
 */
export type SharedSettings = {
  paymentSimulation: boolean
  razorpayMode: "test" | "live"
  razorpayKeyId: string
  razorpayKeySecret: string
  emailSimulation: boolean
  smtpHost: string
  smtpPort: number
  smtpUser: string
  smtpPassword: string
  smtpFromEmail: string
  smtpFromName: string
  adminAlertEmail: string
}

const SAFE_DEFAULTS: SharedSettings = {
  paymentSimulation: true,
  razorpayMode: "test",
  razorpayKeyId: "",
  razorpayKeySecret: "",
  emailSimulation: true,
  smtpHost: "smtp.mailer91.com",
  smtpPort: 587,
  smtpUser: "",
  smtpPassword: "",
  smtpFromEmail: "",
  smtpFromName: "",
  adminAlertEmail: "",
}

export async function getSharedSettings(): Promise<SharedSettings> {
  try {
    const res = await pool.query<{ key: string; value: string | null }>(
      `SELECT key, value FROM site_settings
        WHERE key LIKE 'razorpay%' OR key LIKE 'smtp%'
           OR key IN ('payment_simulation', 'email_simulation', 'admin_alert_email')`,
    )
    const map = new Map(res.rows.map((r) => [r.key, r.value ?? ""]))
    const get = (k: string) => map.get(k) ?? ""

    const mode = get("razorpay_mode") === "live" ? "live" : "test"
    const legacyId = get("razorpay_key_id")
    const legacySecret = get("razorpay_key_secret")
    const keyId =
      mode === "live"
        ? get("razorpay_live_key_id") || (legacyId.startsWith("rzp_live_") ? legacyId : "") || legacyId
        : get("razorpay_test_key_id") || (legacyId.startsWith("rzp_test_") ? legacyId : "") || legacyId
    const keySecret =
      mode === "live" ? get("razorpay_live_key_secret") || legacySecret : get("razorpay_test_key_secret") || legacySecret

    // Speedfest can force simulation on its own (e.g. on a preview), never force it off.
    const forceSim = process.env.SPEEDFEST_PAYMENT_SIMULATION === "true"

    return {
      paymentSimulation: forceSim || (map.get("payment_simulation") ?? "true") !== "false",
      razorpayMode: mode,
      razorpayKeyId: keyId,
      razorpayKeySecret: keySecret,
      emailSimulation:
        process.env.SPEEDFEST_EMAIL_SIMULATION === "true" || (map.get("email_simulation") ?? "true") !== "false",
      smtpHost: get("smtp_host") || "smtp.mailer91.com",
      smtpPort: Number.parseInt(get("smtp_port") || "587", 10) || 587,
      smtpUser: get("smtp_user"),
      smtpPassword: get("smtp_password"),
      smtpFromEmail: get("smtp_from_email"),
      smtpFromName: get("smtp_from_name"),
      adminAlertEmail: get("admin_alert_email"),
    }
  } catch (err) {
    console.error("[speedfest] getSharedSettings failed, using safe defaults:", (err as Error).message)
    return { ...SAFE_DEFAULTS }
  }
}
