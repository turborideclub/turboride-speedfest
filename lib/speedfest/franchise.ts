import "server-only"
import { pool } from "@/lib/db"
import { getAlertAdmin, logAdmin, type Admin } from "./admin/auth"
import { CONTACT, getCity, inr } from "./catalog"
import { getConfig } from "./config"
import { getAdminEmail, sendEmail } from "./email"
import {
  FRANCHISE,
  FUNDING,
  SITE,
  SITE_TENURE,
  TIMELINE,
  answers,
  type FranchiseApplication,
  type FranchiseStatus,
} from "./franchise-catalog"
import { razorpayCreateLink } from "./razorpay"
import {
  EMAIL_RE,
  PHONE_RE,
  checkWithGateway,
  cleanPhone,
  randomCode,
  type PaymentRow,
  type SettleResult,
} from "./registrations"
import { getSharedSettings } from "./site-settings"
import { MEMBERS_URL } from "./urls"

type AppRow = {
  id: string
  member_email: string
  name: string
  email: string
  phone: string
  city_slug: string
  area: string
  background: string
  funding: string
  timeline: string
  site: string
  site_tenure: string | null
  will_help: boolean
  eoi_amount: number
  status: string
  paid_at: Date | null
  decided_at: Date | null
  created_at: Date
}

function toApp(r: AppRow): FranchiseApplication {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    cityId: r.city_slug,
    area: r.area,
    background: r.background,
    funding: r.funding,
    timeline: r.timeline,
    site: r.site,
    siteTenure: r.site_tenure,
    willHelp: r.will_help,
    eoiAmount: r.eoi_amount,
    status: r.status as FranchiseStatus,
    appliedOn: new Date(r.paid_at ?? r.created_at).toISOString(),
    decidedOn: r.decided_at ? new Date(r.decided_at).toISOString() : null,
  }
}

const PAID_STATUSES = `('pending', 'approved', 'rejected')`

/** The member's paid application, if they have one. */
export async function getMemberApplication(memberEmail: string): Promise<FranchiseApplication | null> {
  const r = await pool.query<AppRow>(
    `SELECT * FROM sf_franchise_applications WHERE lower(member_email) = $1 AND status IN ${PAID_STATUSES}
      ORDER BY paid_at DESC LIMIT 1`,
    [memberEmail.toLowerCase()],
  )
  return r.rows[0] ? toApp(r.rows[0]) : null
}

export type FranchiseInput = {
  name: string
  email: string
  phone: string
  city: string
  area: string
  background: string
  funding: string
  timeline: string
  site: string
  siteTenure: string
  willHelp: boolean
}

export type FieldErrors = Partial<Record<keyof FranchiseInput, string>>
export type StartFranchiseResult = { ok: true; redirectUrl: string } | { ok: false; error: string; fields?: FieldErrors }

type Clean = Omit<FranchiseInput, "siteTenure"> & { siteTenure: string | null }

export function validateFranchise(input: FranchiseInput): { ok: true; value: Clean } | { ok: false; fields: FieldErrors } {
  const t = (v: unknown, max: number) => String(v ?? "").trim().replace(/[ \t]+/g, " ").slice(0, max + 1)
  const name = t(input.name, 80)
  const email = t(input.email, 120).toLowerCase()
  const phone = cleanPhone(String(input.phone ?? ""))
  const area = t(input.area, 80)
  const background = String(input.background ?? "").trim().slice(0, 1001)
  const has = (opts: { value: string }[], v: string) => opts.some((o) => o.value === v)
  const fields: FieldErrors = {}
  if (name.length < 2 || name.length > 80) fields.name = "Enter your full name."
  if (!EMAIL_RE.test(email) || email.length > 120) fields.email = "Enter a valid email address."
  if (!PHONE_RE.test(phone)) fields.phone = "Enter a valid 10-digit Indian mobile number."
  if (!getCity(String(input.city ?? ""))) fields.city = "Choose a city."
  if (area.length < 2 || area.length > 80) fields.area = "Enter your neighborhood or area."
  if (background.length < 3) fields.background = "Tell us briefly about your business or work."
  else if (background.length > 1000) fields.background = "Keep it under 1,000 characters."
  if (!has(FUNDING, input.funding)) fields.funding = "Choose an option."
  if (!has(TIMELINE, input.timeline)) fields.timeline = "Choose an option."
  if (!has(SITE, input.site)) fields.site = "Choose an option."
  if (input.site === "yes" && !has(SITE_TENURE, input.siteTenure)) fields.siteTenure = "Choose an option."
  if (!input.willHelp) fields.willHelp = "Tick this to apply. The franchise helps find the site and get the local permissions."
  if (Object.keys(fields).length) return { ok: false, fields }
  return {
    ok: true,
    value: {
      name,
      email,
      phone,
      city: String(input.city),
      area,
      background,
      funding: input.funding,
      timeline: input.timeline,
      site: input.site,
      siteTenure: input.site === "yes" ? input.siteTenure : null,
      willHelp: true,
    },
  }
}

/** Records the application and starts the EOI fee payment. */
export async function startFranchiseApplication(memberEmail: string, input: FranchiseInput, origin: string): Promise<StartFranchiseResult> {
  const v = validateFranchise(input)
  if (!v.ok) return { ok: false, error: "Check the highlighted answers.", fields: v.fields }
  const a = v.value
  const member = memberEmail.toLowerCase()
  if (await getMemberApplication(member)) return { ok: false, error: "You have already applied for a franchise." }

  const [shared, cfg] = await Promise.all([getSharedSettings(), getConfig()])
  const simulate = shared.paymentSimulation
  if (!simulate && !(shared.razorpayKeyId && shared.razorpayKeySecret)) {
    return { ok: false, error: "Payments are unavailable right now. Please try again shortly." }
  }
  const cityName = getCity(a.city)?.name ?? a.city

  // Started a payment a moment ago and came back? Use the same open link with the new answers.
  const open = await pool.query<{ app_id: string; url: string | null }>(
    `SELECT f.id AS app_id, p.detail->>'url' AS url
       FROM sf_franchise_applications f JOIN sf_payments p ON p.franchise_id = f.id
      WHERE lower(f.member_email) = $1 AND f.status = 'unpaid' AND p.status = 'created'
        AND p.created_at > now() - make_interval(mins => $2)
      ORDER BY p.created_at DESC LIMIT 1`,
    [member, cfg.holdMinutes],
  )
  const reuse = open.rows[0]
  if (reuse?.url) {
    await pool.query(
      `UPDATE sf_franchise_applications SET name = $2, email = $3, phone = $4, city_slug = $5, area = $6, background = $7,
              funding = $8, timeline = $9, site = $10, site_tenure = $11, will_help = $12, updated_at = now()
        WHERE id = $1 AND status = 'unpaid'`,
      [reuse.app_id, a.name, a.email, a.phone, a.city, a.area, a.background, a.funding, a.timeline, a.site, a.siteTenure, a.willHelp],
    )
    return { ok: true, redirectUrl: reuse.url }
  }

  const id = `FR-${randomCode(6)}`
  const ref = `SFP-${Date.now().toString(36).toUpperCase()}-${randomCode(4)}`
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    await client.query(
      `INSERT INTO sf_franchise_applications
         (id, member_email, name, email, phone, city_slug, area, background, funding, timeline, site, site_tenure, will_help, eoi_amount)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [id, member, a.name, a.email, a.phone, a.city, a.area, a.background, a.funding, a.timeline, a.site, a.siteTenure, a.willHelp, FRANCHISE.eoiFee],
    )
    await client.query(
      `INSERT INTO sf_payments (id, franchise_id, kind, amount, gateway, status) VALUES ($1, $2, 'franchise', $3, $4, 'created')`,
      [ref, id, FRANCHISE.eoiFee, simulate ? "simulation" : "razorpay"],
    )
    await client.query("COMMIT")
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("[speedfest] startFranchiseApplication failed:", err)
    return { ok: false, error: "Something went wrong. Please try again." }
  } finally {
    client.release()
  }

  const callbackUrl = `${origin}/members/callback?ref=${encodeURIComponent(ref)}`
  if (simulate) {
    const url = `${callbackUrl}&sim=1`
    await pool.query(`UPDATE sf_payments SET detail = jsonb_build_object('url', $2::text) WHERE id = $1`, [ref, url])
    return { ok: true, redirectUrl: url }
  }
  const link = await razorpayCreateLink(
    { keyId: shared.razorpayKeyId, keySecret: shared.razorpayKeySecret },
    {
      reference: ref,
      amountPaise: FRANCHISE.eoiFee * 100,
      callbackUrl,
      description: `Speedfest franchise EOI fee, ${cityName} (${id})`,
      expireBy: new Date(Date.now() + Math.max(cfg.holdMinutes, 16) * 60_000),
      customer: { name: a.name, email: a.email, phone: a.phone },
    },
  )
  if (!link.ok) {
    console.error("[speedfest] Razorpay link failed:", link.error)
    await pool.query(`UPDATE sf_payments SET status = 'failed', updated_at = now() WHERE id = $1`, [ref]).catch(() => {})
    await pool.query(`UPDATE sf_franchise_applications SET status = 'failed', updated_at = now() WHERE id = $1`, [id]).catch(() => {})
    return { ok: false, error: "We could not start the payment. Please try again." }
  }
  await pool.query(
    `UPDATE sf_payments SET gateway_order_id = $2, detail = jsonb_build_object('url', $3::text), updated_at = now() WHERE id = $1`,
    [ref, link.linkId, link.url],
  )
  return { ok: true, redirectUrl: link.url }
}

/** Confirms an EOI payment. Like settlePayment: only the first successful call changes anything. */
export async function settleFranchisePayment(pay: PaymentRow, hint?: { paymentId?: string | null }): Promise<SettleResult> {
  const done: SettleResult = { state: "paid", kind: "franchise", registration: null }
  if (!pay.franchise_id) return { state: "unknown", registration: null }
  if (pay.status === "paid") return done
  const check = await checkWithGateway(pay, hint)
  if (check.state === "failed") {
    await pool.query(`UPDATE sf_payments SET status = 'failed', updated_at = now() WHERE id = $1 AND status = 'created'`, [pay.id])
    await pool.query(`UPDATE sf_franchise_applications SET status = 'failed', updated_at = now() WHERE id = $1 AND status = 'unpaid'`, [
      pay.franchise_id,
    ])
    return { state: "failed", kind: "franchise", registration: null }
  }
  if (check.state !== "paid") return { state: "pending", kind: "franchise", registration: null }

  const client = await pool.connect()
  let first = false
  try {
    await client.query("BEGIN")
    const locked = await client.query<{ status: string }>(`SELECT status FROM sf_payments WHERE id = $1 FOR UPDATE`, [pay.id])
    if (locked.rows[0]?.status !== "paid") {
      first = true
      await client.query(
        `UPDATE sf_payments SET status = 'paid', amount_paid = $2, gateway_payment_id = $3, paid_at = now(), updated_at = now() WHERE id = $1`,
        [pay.id, Math.round(check.paidPaise / 100), check.paymentId],
      )
      // Money was taken, so the application stands even if a link error had marked it failed.
      await client.query(
        `UPDATE sf_franchise_applications SET status = 'pending', paid_at = now(), updated_at = now()
          WHERE id = $1 AND status IN ('unpaid', 'failed')`,
        [pay.franchise_id],
      )
    }
    await client.query("COMMIT")
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {})
    console.error("[speedfest] franchise settle failed:", err)
    return { state: "pending", kind: "franchise", registration: null }
  } finally {
    client.release()
  }
  if (first) await sendFranchiseReceived(pay.franchise_id).catch((err) => console.error("[speedfest] franchise emails failed:", err))
  return done
}

async function loadApp(id: string): Promise<FranchiseApplication | null> {
  const r = await pool.query<AppRow>(`SELECT * FROM sf_franchise_applications WHERE id = $1`, [id])
  return r.rows[0] ? toApp(r.rows[0]) : null
}

const SIGN_OFF = [`Questions? Reply to this email or WhatsApp us on ${CONTACT.phoneLabel}.`, "", "Team Turboride"]

async function sendFranchiseReceived(id: string) {
  const a = await loadApp(id)
  if (!a) return
  const city = getCity(a.cityId)?.name ?? a.cityId
  await sendEmail({
    to: a.email,
    subject: `Franchise application received: Speedfest ${city} (${a.id})`,
    body: [
      `Hi ${a.name.split(" ")[0]},`,
      "",
      `Thanks for applying for a Turboride Speedfest franchise in ${city}. We have received your EOI fee of ${inr(a.eoiAmount)}.`,
      "",
      `Reference: ${a.id}`,
      "",
      "What happens next:",
      "1. We review your application. Not every application is chosen.",
      `2. If you are chosen, you pay the balance of ${inr(FRANCHISE.balance)} and become the official franchise.`,
      "",
      `If you are not selected, your EOI fee of ${inr(a.eoiAmount)} is refunded.`,
      "",
      `We will contact you on +91 ${a.phone} or ${a.email}. You can see your application in the members area: ${MEMBERS_URL}#franchise`,
      "",
      ...SIGN_OFF,
    ].join("\n"),
  })
  const admin = await getAlertAdmin()
  if (admin && !admin.notifyOnBooking) return
  await sendEmail({
    to: admin?.email || (await getAdminEmail()),
    subject: `New franchise application: ${city} (${a.id})`,
    body: [
      `Reference: ${a.id}`,
      `Applicant: ${a.name}, ${a.email}, +91 ${a.phone}`,
      ...answers(a).map((x) => `${x.label}: ${x.value}`),
      `EOI fee paid: ${inr(a.eoiAmount)}`,
      "",
      "Review it in the admin, under Franchise.",
    ].join("\n"),
  })
}

// ---- Admin ----

export async function listFranchiseApplications(): Promise<FranchiseApplication[]> {
  const r = await pool.query<AppRow>(
    `SELECT * FROM sf_franchise_applications WHERE status IN ${PAID_STATUSES} ORDER BY paid_at DESC, id DESC`,
  )
  return r.rows.map(toApp)
}

export type DecideResult = { ok: true; message: string } | { ok: false; error: string }

/** Approve or reject an application that is awaiting review, and tell the applicant. */
export async function decideFranchise(admin: Admin, id: string, decision: "approved" | "rejected"): Promise<DecideResult> {
  const r = await pool.query<AppRow>(
    `UPDATE sf_franchise_applications SET status = $2, decided_at = now(), decided_by = $3, updated_at = now()
      WHERE id = $1 AND status = 'pending' RETURNING *`,
    [id, decision, admin.email],
  )
  const row = r.rows[0]
  if (!row) return { ok: false, error: "This application was already decided. Reload to see it." }
  await logAdmin(admin.email, `franchise_${decision}`, null, { application: id })
  const a = toApp(row)
  const city = getCity(a.cityId)?.name ?? a.cityId
  const first = a.name.split(" ")[0]
  await sendEmail(
    decision === "approved"
      ? {
          to: a.email,
          subject: `Your Speedfest franchise application is approved (${a.id})`,
          body: [
            `Hi ${first},`,
            "",
            `Good news: your application for a Turboride Speedfest franchise in ${city} is approved.`,
            "",
            `The next step is the balance of ${inr(FRANCHISE.balance)}. We will contact you on +91 ${a.phone} with the details. Once it is paid, you are the official franchise.`,
            "",
            `Reference: ${a.id}`,
            "",
            ...SIGN_OFF,
          ].join("\n"),
        }
      : {
          to: a.email,
          subject: `Your Speedfest franchise application (${a.id})`,
          body: [
            `Hi ${first},`,
            "",
            `Thank you for applying for a Turboride Speedfest franchise in ${city}. We are not able to go ahead with your application this time.`,
            "",
            `Your EOI fee of ${inr(a.eoiAmount)} is being refunded to the payment method you used.`,
            "",
            `Reference: ${a.id}`,
            "",
            ...SIGN_OFF,
          ].join("\n"),
        },
  ).catch((err) => console.error("[speedfest] franchise decision email failed:", err))
  return decision === "approved"
    ? { ok: true, message: `Application approved. ${a.name} now pays the balance of ${inr(FRANCHISE.balance)}. We emailed them.` }
    : {
        ok: true,
        message: `Application rejected. We emailed ${a.name}. Refund the EOI fee of ${inr(a.eoiAmount)} in the Razorpay dashboard.`,
      }
}
