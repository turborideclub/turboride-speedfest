import "server-only"
import nodemailer from "nodemailer"
import { CONTACT } from "./catalog"
import { getSharedSettings } from "./site-settings"

/**
 * Transactional email through the same MSG91 SMTP account as book.turboridesupercars.com.
 * Honours the shared "email simulation" switch: when it is on (or SMTP is incomplete),
 * nothing is sent and the call reports simulated: true.
 */
export type SendResult = { ok: boolean; simulated: boolean; error?: string }

export type Mailer = {
  send: (input: { to: string; subject: string; body: string }) => Promise<SendResult>
  close: () => void
}

/**
 * One SMTP connection pool for many emails (the outbox sends hundreds at once). Close it when
 * done. In simulation, or without SMTP settings, nothing is sent.
 */
export async function createMailer(): Promise<Mailer> {
  const s = await getSharedSettings()
  const configured = Boolean(s.smtpHost && s.smtpUser && s.smtpPassword && s.smtpFromEmail)
  if (s.emailSimulation || !configured) {
    return {
      send: async (input) => {
        console.log("[speedfest] email simulated:", { to: input.to, subject: input.subject })
        return { ok: true, simulated: true }
      },
      close: () => {},
    }
  }
  const transporter = nodemailer.createTransport({
    pool: true,
    maxConnections: 3,
    host: s.smtpHost,
    port: s.smtpPort,
    secure: s.smtpPort === 465,
    auth: { user: s.smtpUser, pass: s.smtpPassword },
  })
  return {
    send: async (input) => {
      try {
        await transporter.sendMail({
          from: `"Turboride Speedfest" <${s.smtpFromEmail}>`,
          to: input.to,
          replyTo: CONTACT.email,
          subject: input.subject,
          text: input.body,
          html: renderEmailHtml(input.subject, input.body),
          headers: { "Auto-Submitted": "auto-generated", "X-Auto-Response-Suppress": "OOF, AutoReply" },
        })
        return { ok: true, simulated: false }
      } catch (err) {
        const message = err instanceof Error ? err.message : "SMTP error"
        console.error("[speedfest] email failed:", message)
        return { ok: false, simulated: false, error: message }
      }
    },
    close: () => transporter.close(),
  }
}

export async function sendEmail(input: { to: string; subject: string; body: string }): Promise<SendResult> {
  const mailer = await createMailer()
  try {
    return await mailer.send(input)
  } finally {
    mailer.close()
  }
}

/** The address emails are sent from, for the admin preview. */
export async function getFromAddress(): Promise<string> {
  const s = await getSharedSettings()
  return s.smtpFromEmail || CONTACT.email
}

/** Admin alerts go to the booking app's alert address, falling back to the public inbox. */
export async function getAdminEmail(): Promise<string> {
  const s = await getSharedSettings()
  return s.adminAlertEmail || CONTACT.email
}

function escape(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
}

export function renderEmailHtml(subject: string, body: string): string {
  const html = escape(body)
    .replace(
      /(https?:\/\/[^\s<]+)/g,
      (url) => `<a href="${url}" style="color:#d8151e;font-weight:600;text-decoration:underline;">${url}</a>`,
    )
    .replace(/\n/g, "<br>")
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${escape(subject)}</title></head>
<body style="margin:0;padding:0;background:#eef0f3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#131922;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#eef0f3;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #dbdee2;border-radius:12px;overflow:hidden;">
        <tr><td style="padding:20px 28px;border-bottom:3px solid #d8151e;">
          <span style="font-size:22px;font-weight:800;font-style:italic;text-transform:uppercase;letter-spacing:.5px;">Turboride <span style="color:#d8151e;">Speedfest</span></span>
        </td></tr>
        <tr><td style="padding:28px;font-size:15px;line-height:1.7;">${html}</td></tr>
        <tr><td style="padding:18px 28px;background:#fbfcfd;border-top:1px solid #dbdee2;color:#4e5661;font-size:12px;line-height:1.6;">
          Turboride Supercars · ${CONTACT.email} · ${CONTACT.phoneLabel}<br>
          This is a transactional message about your Turboride Speedfest pre-registration.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}
