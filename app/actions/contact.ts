"use server"

import { pool } from "@/lib/db"
import { checkContact, type ContactErrors } from "@/lib/speedfest/contact"
import { getAdminEmail, sendEmail } from "@/lib/speedfest/email"

export type ContactState = { ok: true; name: string } | { ok: false; errors: ContactErrors; message?: string } | null

export async function sendContactMessage(_prev: ContactState, form: FormData): Promise<ContactState> {
  const { values, errors } = checkContact({
    name: String(form.get("name") ?? ""),
    email: String(form.get("email") ?? ""),
    subject: String(form.get("subject") ?? ""),
    message: String(form.get("message") ?? ""),
  })
  if (Object.keys(errors).length) return { ok: false, errors }
  const { name, email, subject, message } = values

  try {
    await pool.query(`INSERT INTO sf_contact_messages (name, email, subject, message) VALUES ($1, $2, $3, $4)`, [
      name,
      email,
      subject,
      message,
    ])
  } catch (err) {
    console.error("[speedfest] contact insert failed:", err)
  }
  const sent = await sendEmail({
    to: await getAdminEmail(),
    subject: `Speedfest question from ${name}: ${subject}`,
    body: `Name: ${name}\nEmail: ${email}\nSubject: ${subject}\n\n${message}`,
  })
  if (!sent.ok) return { ok: false, errors: {}, message: "We could not send your message. Please WhatsApp us instead." }
  return { ok: true, name }
}
