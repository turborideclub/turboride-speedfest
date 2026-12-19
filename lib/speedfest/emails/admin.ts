import "server-only"
import { pool } from "@/lib/db"
import { logAdmin, type Admin } from "../admin/auth"
import { CITIES, getCity } from "../catalog"
import { sendEmail } from "../email"
import { bulkRecipients, regVars } from "./automations"
import { getCopyConfig, getTemplates, queueEmails, renderTemplate, sendQueuedSoon } from "./send"
import {
  BODY_MAX,
  BULK_AUDIENCES,
  BULK_PLACEHOLDERS,
  SUBJECT_MAX,
  sampleVars,
  unknownPlaceholders,
  type BulkAudience,
  type PlaceholderKey,
  type TemplateId,
} from "./templates"

export type EmailResult = { ok: true; message: string } | { ok: false; error: string }

function checkCopy(subject: string, body: string, allowed: PlaceholderKey[]): string | null {
  if (!subject.trim()) return "Add a subject."
  if (subject.length > SUBJECT_MAX) return `Keep the subject under ${SUBJECT_MAX} characters.`
  if (/[\r\n]/.test(subject)) return "The subject must be one line."
  if (!body.trim()) return "Add the email body."
  if (body.length > BODY_MAX) return `Keep the body under ${BODY_MAX.toLocaleString("en-IN")} characters.`
  const unknown = unknownPlaceholders(`${subject}\n${body}`, allowed)
  if (unknown.length) {
    return `This email cannot use ${unknown.map((k) => `{{${k}}}`).join(", ")}. Use only the placeholders listed below.`
  }
  return null
}

export async function saveTemplate(
  admin: Admin,
  id: string,
  input: { enabled: boolean; subject: string; body: string; delayDays: number | null },
): Promise<EmailResult> {
  const t = (await getTemplates()).find((x) => x.id === id)
  if (!t) return { ok: false, error: "Email not found." }
  const subject = String(input.subject ?? "").trim()
  const body = String(input.body ?? "").replace(/\r\n/g, "\n").trim()
  const bad = checkCopy(subject, body, t.placeholders)
  if (bad) return { ok: false, error: bad }
  let delay: number | null = null
  if (t.delay) {
    const d = Number(input.delayDays)
    if (!Number.isInteger(d) || d < 0 || d > 60) return { ok: false, error: "Enter the days as a whole number from 0 to 60." }
    delay = d
  }
  const enabled = t.required ? true : !!input.enabled
  // Copy equal to the default is stored as "default", so it follows later price or seat changes.
  await pool.query(
    `INSERT INTO sf_email_templates (id, enabled, subject, body, delay_days, updated_by, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, now())
     ON CONFLICT (id) DO UPDATE SET enabled = EXCLUDED.enabled, subject = EXCLUDED.subject, body = EXCLUDED.body,
       delay_days = EXCLUDED.delay_days, updated_by = EXCLUDED.updated_by, updated_at = now()`,
    [
      id,
      enabled,
      subject === t.defaultSubject ? null : subject,
      body === t.defaultBody ? null : body,
      delay === t.defaultDelayDays ? null : delay,
      admin.email,
    ],
  )
  await logAdmin(admin.email, "email_template", null, { id, enabled, delay })
  return { ok: true, message: enabled ? `Saved. "${t.name}" is on.` : `Saved. "${t.name}" is off and will not be sent.` }
}

export async function restoreTemplate(admin: Admin, id: string): Promise<EmailResult> {
  const t = (await getTemplates()).find((x) => x.id === id)
  if (!t) return { ok: false, error: "Email not found." }
  await pool.query(`UPDATE sf_email_templates SET subject = NULL, body = NULL, delay_days = NULL, updated_by = $2, updated_at = now() WHERE id = $1`, [
    id,
    admin.email,
  ])
  await logAdmin(admin.email, "email_template_restore", null, { id })
  return { ok: true, message: `Restored the default copy of "${t.name}".` }
}

/** Sends the copy being edited (saved or not) to the admin, with the sample details. */
export async function sendTemplateTest(admin: Admin, id: string, subject: string, body: string): Promise<EmailResult> {
  const t = (await getTemplates()).find((x) => x.id === id)
  if (!t) return { ok: false, error: "Email not found." }
  const bad = checkCopy(String(subject ?? "").trim(), String(body ?? ""), t.placeholders)
  if (bad) return { ok: false, error: bad }
  const r = renderTemplate({ subject: String(subject), body: String(body) }, sampleVars(await getCopyConfig()))
  const sent = await sendEmail({ to: admin.email, subject: `[Test] ${r.subject}`, body: r.body })
  if (!sent.ok) return { ok: false, error: "The test email could not be sent. Check the email settings." }
  return { ok: true, message: sent.simulated ? `Email simulation is on, so nothing was sent to ${admin.email}.` : `Test email sent to ${admin.email}.` }
}

// ---- Bulk email ----

export type BulkInput = { subject: string; body: string; audience: string; cities: string[] }

function cleanBulk(input: BulkInput): { ok: true; subject: string; body: string; audience: BulkAudience; cities: string[] } | { ok: false; error: string } {
  const subject = String(input.subject ?? "").trim()
  const body = String(input.body ?? "").replace(/\r\n/g, "\n").trim()
  const audience = BULK_AUDIENCES.find((a) => a.id === input.audience)?.id
  if (!audience) return { ok: false, error: "Choose who to send it to." }
  const cities = Array.from(new Set((input.cities ?? []).map(String))).filter((c) => getCity(c))
  if (!cities.length) return { ok: false, error: "Choose at least one city." }
  const bad = checkCopy(subject, body, BULK_PLACEHOLDERS)
  if (bad) return { ok: false, error: bad }
  return { ok: true, subject, body, audience, cities }
}

export async function sendBulk(admin: Admin, input: BulkInput): Promise<EmailResult> {
  const c = cleanBulk(input)
  if (!c.ok) return c
  const regs = await bulkRecipients(c.audience, c.cities)
  if (!regs.length) return { ok: false, error: "No members match. Choose another group or more cities." }
  const b = await pool.query<{ id: string }>(
    `INSERT INTO sf_bulk_emails (subject, body, audience, cities, recipients, admin_email) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [c.subject, c.body, c.audience, c.cities, regs.length, admin.email],
  )
  const bulkId = Number(b.rows[0].id)
  const n = await queueEmails(
    regs.map((r) => ({
      key: `bulk:${bulkId}:${r.id}`,
      to: r.buyerEmail,
      bulkId,
      regId: r.id,
      ...renderTemplate({ subject: c.subject, body: c.body }, regVars(r)),
    })),
  )
  await logAdmin(admin.email, "bulk_email", null, { bulkId, audience: c.audience, cities: c.cities, recipients: n })
  sendQueuedSoon()
  return { ok: true, message: `Sending to ${n} member${n === 1 ? "" : "s"}. It goes out over the next few minutes.` }
}

export async function sendBulkTest(admin: Admin, input: BulkInput): Promise<EmailResult> {
  const c = cleanBulk({ ...input, cities: input.cities?.length ? input.cities : CITIES.map((x) => x.id) })
  if (!c.ok) return c
  const r = renderTemplate({ subject: c.subject, body: c.body }, sampleVars(await getCopyConfig()))
  const sent = await sendEmail({ to: admin.email, subject: `[Test] ${r.subject}`, body: r.body })
  if (!sent.ok) return { ok: false, error: "The test email could not be sent. Check the email settings." }
  return { ok: true, message: sent.simulated ? `Email simulation is on, so nothing was sent to ${admin.email}.` : `Test email sent to ${admin.email}.` }
}

export type BulkRow = {
  id: number
  subject: string
  audience: BulkAudience
  cities: string[]
  recipients: number
  sent: number
  failed: number
  createdAt: string
}

export async function listBulkEmails(): Promise<BulkRow[]> {
  const r = await pool.query<{
    id: string
    subject: string
    audience: BulkAudience
    cities: string[]
    recipients: number
    sent: number
    failed: number
    created_at: Date
  }>(
    `SELECT b.id, b.subject, b.audience, b.cities, b.recipients, b.created_at,
            count(o.id) FILTER (WHERE o.status = 'sent')::int AS sent,
            count(o.id) FILTER (WHERE o.status = 'failed')::int AS failed
       FROM sf_bulk_emails b LEFT JOIN sf_email_outbox o ON o.bulk_id = b.id
      GROUP BY b.id ORDER BY b.created_at DESC LIMIT 50`,
  )
  return r.rows.map((x) => ({
    id: Number(x.id),
    subject: x.subject,
    audience: x.audience,
    cities: x.cities,
    recipients: x.recipients,
    sent: x.sent,
    failed: x.failed,
    createdAt: new Date(x.created_at).toISOString(),
  }))
}

export async function outboxPending(): Promise<number> {
  const r = await pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM sf_email_outbox WHERE status IN ('pending', 'sending')`)
  return r.rows[0]?.n ?? 0
}

export type { TemplateId }
