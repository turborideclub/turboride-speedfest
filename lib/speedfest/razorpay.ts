import "server-only"

/**
 * Razorpay Payment Links, the same flow as book.turboridesupercars.com: create a link,
 * send the buyer to it, Razorpay redirects back to our callback, and we confirm the
 * result server-to-server. Amounts and status are never taken from the browser.
 */

export type RazorpayConfig = { keyId: string; keySecret: string }
export type PaymentState = "paid" | "pending" | "failed"
export type VerifyResult = { state: PaymentState; amountPaise: number; paymentId?: string }

const API = "https://api.razorpay.com/v1"

function authHeader(cfg: RazorpayConfig): string {
  return "Basic " + Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString("base64")
}

function tenDigits(raw: string): string {
  const d = (raw || "").replace(/\D/g, "")
  if (d.length === 12 && d.startsWith("91")) return d.slice(2)
  if (d.length === 11 && d.startsWith("0")) return d.slice(1)
  return d
}

export async function razorpayCreateLink(
  cfg: RazorpayConfig,
  args: {
    reference: string
    amountPaise: number
    callbackUrl: string
    description: string
    expireBy: Date
    customer: { name: string; email: string; phone: string }
  },
): Promise<{ ok: true; url: string; linkId: string } | { ok: false; error: string }> {
  try {
    const name = args.customer.name.trim()
    const email = args.customer.email.trim().toLowerCase()
    const phone = tenDigits(args.customer.phone)
    const contact = phone ? `+91${phone}` : ""
    const res = await fetch(`${API}/payment_links`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: authHeader(cfg) },
      body: JSON.stringify({
        amount: args.amountPaise,
        currency: "INR",
        accept_partial: false,
        reference_id: args.reference,
        description: args.description,
        expire_by: Math.floor(args.expireBy.getTime() / 1000),
        customer: { name, email, contact: contact || undefined },
        notify: { sms: false, email: false },
        reminder_enable: false,
        callback_url: args.callbackUrl,
        callback_method: "get",
        options: {
          checkout: {
            name: "Turboride Speedfest",
            prefill: { name, email, contact },
            readonly: { name: 1, email: 1, contact: 1 },
            theme: { color: "#d8151e" },
          },
        },
        notes: { reference: args.reference, app: "speedfest", customer_email: email },
      }),
      cache: "no-store",
    })
    const json = (await res.json().catch(() => ({}))) as {
      id?: string
      short_url?: string
      error?: { description?: string }
    }
    if (!res.ok || !json.id || !json.short_url) {
      return { ok: false, error: json.error?.description || `Razorpay create-link failed (${res.status})` }
    }
    return { ok: true, url: json.short_url, linkId: json.id }
  } catch (err) {
    return { ok: false, error: (err as Error).message }
  }
}

type RzpPayment = { id?: string; status?: string; amount?: number; notes?: Record<string, string> | string[] }

async function fetchPayment(cfg: RazorpayConfig, paymentId: string): Promise<RzpPayment | null> {
  try {
    const res = await fetch(`${API}/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: authHeader(cfg) },
      cache: "no-store",
    })
    if (!res.ok) return null
    return (await res.json().catch(() => null)) as RzpPayment | null
  } catch {
    return null
  }
}

/**
 * Authoritative status. The link's own status can lag the capture by a few seconds, so if
 * the link is not "paid" yet we also check the payments made against it (and the payment
 * id Razorpay passed back on the callback, if it carries our reference).
 */
export async function razorpayVerify(
  cfg: RazorpayConfig,
  linkId: string,
  hint?: { paymentId?: string | null; reference?: string | null },
): Promise<VerifyResult> {
  const res = await fetch(`${API}/payment_links/${encodeURIComponent(linkId)}`, {
    headers: { Authorization: authHeader(cfg) },
    cache: "no-store",
  })
  if (!res.ok) return { state: "pending", amountPaise: 0 }
  const json = (await res.json().catch(() => ({}))) as {
    status?: string
    amount_paid?: number
    reference_id?: string
    payments?: { payment_id?: string; status?: string; amount?: number }[] | null
  }
  const linkPaymentIds = (json.payments ?? []).map((p) => p.payment_id).filter(Boolean) as string[]

  if (json.status === "paid") {
    const captured = (json.payments ?? []).find((p) => p.status === "captured")
    return { state: "paid", amountPaise: Number(json.amount_paid ?? 0), paymentId: captured?.payment_id ?? linkPaymentIds[0] }
  }

  const reference = hint?.reference || json.reference_id || null
  const candidates = Array.from(new Set([hint?.paymentId, ...linkPaymentIds].filter(Boolean) as string[]))
  for (const pid of candidates) {
    const p = await fetchPayment(cfg, pid)
    if (!p || p.status !== "captured") continue
    const notes = (p.notes && !Array.isArray(p.notes) ? p.notes : {}) as Record<string, string>
    if (linkPaymentIds.includes(pid) || (!!reference && notes.reference === reference)) {
      return { state: "paid", amountPaise: Number(p.amount ?? 0), paymentId: pid }
    }
  }

  if (json.status === "cancelled" || json.status === "expired") return { state: "failed", amountPaise: 0 }
  return { state: "pending", amountPaise: 0 }
}
