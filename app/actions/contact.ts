"use server"

import { pool } from "@/lib/db"
import { getAdminEmail, sendEmail } from "@/lib/speedfest/email"
import { cleanPhone } from "@/lib/speedfest/registrations"

export type ContactState = { ok: boolean; message: string } | null

export async function sendContactMessage(_prev: ContactState, form: FormData): Promise<ContactState> {
  const name = String(form.get("name") ?? "").trim().slice(0, 80)
  const mobile = cleanPhone(String(form.get("mobile") ?? ""))
  const message = String(form.get("message") ?? "").trim().slice(0, 500)
  if (name.length < 2) return { ok: false, message: "Enter your name." }
  if (!/^[6-9]\d{9}$/.test(mobile)) return { ok: false, message: "Enter a valid 10-digit mobile number." }
  if (message.length < 5) return { ok: false, message: "Write your message." }

  try {
    await pool.query(`INSERT INTO sf_contact_messages (name, mobile, message) VALUES ($1, $2, $3)`, [name, mobile, message])
  } catch (err) {
    console.error("[speedfest] contact insert failed:", err)
  }
  const sent = await sendEmail({
    to: await getAdminEmail(),
    subject: `Speedfest question from ${name}`,
    body: `Name: ${name}\nMobile: +91 ${mobile}\n\n${message}`,
  })
  if (!sent.ok) return { ok: false, message: "We could not send your message. Please WhatsApp us instead." }
  return { ok: true, message: "Thanks. We will get back to you soon." }
}
