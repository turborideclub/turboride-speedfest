import "server-only"
import { after } from "next/server"
import { pool } from "@/lib/db"
import { getConfig } from "../config"
import { createMailer, sendEmail, type SendResult } from "../email"
import {
  buildTemplates,
  fillPlaceholders,
  type CopyConfig,
  type TemplateDef,
  type TemplateId,
  type Vars,
} from "./templates"

export type TemplateState = TemplateDef & {
  enabled: boolean
  /** The delay in use (reminders only). */
  delayDays: number | null
  /** The subject or body differs from the default copy. */
  customised: boolean
  defaultSubject: string
  defaultBody: string
  defaultDelayDays: number | null
}

export async function getCopyConfig(): Promise<CopyConfig> {
  const cfg = await getConfig()
  return {
    pricePerCar: cfg.pricePerCar,
    discountPercent: cfg.discountPercent,
    preRegPerCar: cfg.preRegPerCar,
    secondPercent: cfg.secondPercent,
    comboDiscountPercent: cfg.comboDiscountPercent,
    entriesPerCar: cfg.entriesPerCar,
    daysToFill: cfg.daysToFill,
  }
}

/** The 10 emails with the admin's edits applied over the default copy. */
export async function getTemplates(): Promise<TemplateState[]> {
  const defs = buildTemplates(await getCopyConfig())
  let rows: { id: string; enabled: boolean; subject: string | null; body: string | null; delay_days: number | null }[] = []
  try {
    rows = (await pool.query(`SELECT id, enabled, subject, body, delay_days FROM sf_email_templates`)).rows
  } catch (err) {
    console.error("[speedfest] email templates unavailable, using the default copy:", (err as Error).message)
  }
  return defs.map((d) => {
    const row = rows.find((r) => r.id === d.id)
    const subject = row?.subject ?? d.subject
    const body = row?.body ?? d.body
    const defaultDelayDays = d.delay?.days ?? null
    return {
      ...d,
      subject,
      body,
      enabled: d.required ? true : (row?.enabled ?? true),
      delayDays: d.delay ? (row?.delay_days ?? defaultDelayDays) : null,
      customised: subject !== d.subject || body !== d.body,
      defaultSubject: d.subject,
      defaultBody: d.body,
      defaultDelayDays,
    }
  })
}

export async function getTemplate(id: TemplateId): Promise<TemplateState> {
  const all = await getTemplates()
  return all.find((t) => t.id === id)!
}

export function renderTemplate(t: { subject: string; body: string }, vars: Vars): { subject: string; body: string } {
  // Subjects are one line.
  return { subject: fillPlaceholders(t.subject, vars).replace(/\s+/g, " ").trim(), body: fillPlaceholders(t.body, vars) }
}

export type TemplateSendResult = SendResult & { skipped?: boolean }

/**
 * Sends one automated email now, unless the admin turned it off. `force` (an admin resending
 * by hand) sends it even when it is off.
 */
export async function sendTemplate(id: TemplateId, to: string, vars: Vars, opts: { force?: boolean } = {}): Promise<TemplateSendResult> {
  const t = await getTemplate(id)
  if (!t.enabled && !opts.force) return { ok: true, simulated: false, skipped: true }
  return sendEmail({ to, ...renderTemplate(t, vars) })
}

// ---- Outbox: emails that go to many people at once ----

export type OutboxItem = {
  key: string
  to: string
  subject: string
  body: string
  templateId?: TemplateId | null
  bulkId?: number | null
  regId?: string | null
}

/** Adds emails to the outbox. Any key that was queued before is skipped. Returns how many were added. */
export async function queueEmails(items: OutboxItem[]): Promise<number> {
  let added = 0
  for (let i = 0; i < items.length; i += 200) {
    const chunk = items.slice(i, i + 200)
    const r = await pool.query(
      `INSERT INTO sf_email_outbox (dedupe_key, to_email, subject, body, template_id, bulk_id, registration_id)
       SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::bigint[], $7::text[])
       ON CONFLICT (dedupe_key) DO NOTHING`,
      [
        chunk.map((x) => x.key),
        chunk.map((x) => x.to),
        chunk.map((x) => x.subject),
        chunk.map((x) => x.body),
        chunk.map((x) => x.templateId ?? null),
        chunk.map((x) => x.bulkId ?? null),
        chunk.map((x) => x.regId ?? null),
      ],
    )
    added += r.rowCount ?? 0
  }
  return added
}

const MAX_ATTEMPTS = 5

/**
 * Sends what is waiting in the outbox, in batches, until it is empty or the time budget is
 * used. Rows are claimed with SKIP LOCKED, so two runs at once never send the same email.
 */
export async function drainOutbox(budgetMs = 200_000): Promise<{ sent: number; failed: number }> {
  const until = Date.now() + budgetMs
  let sent = 0
  let failed = 0
  let mailer: Awaited<ReturnType<typeof createMailer>> | null = null
  try {
    while (Date.now() < until) {
      const batch = await pool.query<{ id: string; to_email: string; subject: string; body: string; attempts: number }>(
        `UPDATE sf_email_outbox SET status = 'sending', attempts = attempts + 1, locked_until = now() + interval '5 minutes'
          WHERE id IN (
            SELECT id FROM sf_email_outbox
             WHERE (status = 'pending' OR (status = 'sending' AND locked_until < now())) AND attempts < $1
             ORDER BY id LIMIT 20 FOR UPDATE SKIP LOCKED)
          RETURNING id, to_email, subject, body, attempts`,
        [MAX_ATTEMPTS],
      )
      if (!batch.rows.length) break
      mailer ??= await createMailer()
      for (const row of batch.rows) {
        const r = await mailer.send({ to: row.to_email, subject: row.subject, body: row.body })
        if (r.ok) {
          sent++
          await pool.query(`UPDATE sf_email_outbox SET status = 'sent', sent_at = now(), last_error = NULL WHERE id = $1`, [row.id])
        } else {
          failed++
          await pool.query(
            `UPDATE sf_email_outbox SET status = $2, last_error = $3, locked_until = NULL WHERE id = $1`,
            [row.id, row.attempts >= MAX_ATTEMPTS ? "failed" : "pending", (r.error ?? "send failed").slice(0, 500)],
          )
        }
      }
    }
  } catch (err) {
    console.error("[speedfest] outbox drain failed:", err)
  } finally {
    mailer?.close()
  }
  if (sent || failed) console.log("[speedfest] outbox:", { sent, failed })
  return { sent, failed }
}

/** Sends the outbox after the response, so the page or action is not held up. */
export function sendQueuedSoon(): void {
  try {
    after(() => drainOutbox())
  } catch {
    // Outside a request (should not happen): send now without waiting.
    void drainOutbox()
  }
}

let lastBackgroundDrain = 0

/** From admin page views: picks up anything left over, at most once a minute per server. */
export function drainOutboxInBackground(): void {
  const now = Date.now()
  if (now - lastBackgroundDrain < 60_000) return
  lastBackgroundDrain = now
  sendQueuedSoon()
}
