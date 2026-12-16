import { NextResponse, type NextRequest } from "next/server"
import { settlePayment } from "@/lib/speedfest/registrations"

/**
 * Razorpay webhook (payment_link.paid). A safety net for buyers who close the tab before the
 * redirect. We only read our reference from the body; settlePayment re-verifies with Razorpay
 * before changing anything, so a forged call cannot mark an unpaid order as paid.
 */
export async function POST(req: NextRequest) {
  let payload: unknown
  try {
    payload = await req.json()
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  const p = payload as { payload?: { payment_link?: { entity?: { reference_id?: string; notes?: { reference?: string } } } } }
  const link = p?.payload?.payment_link?.entity
  const ref = link?.reference_id ?? link?.notes?.reference ?? null
  if (!ref || !ref.startsWith("SFP-")) return NextResponse.json({ ok: true, ignored: true })
  try {
    const r = await settlePayment(ref)
    return NextResponse.json({ ok: true, state: r.state })
  } catch (err) {
    console.error("[speedfest] webhook settle failed:", err)
    return NextResponse.json({ ok: false })
  }
}
