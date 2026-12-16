import { NextResponse, type NextRequest } from "next/server"
import { reconcilePayments } from "@/lib/speedfest/registrations"

/** Re-checks unconfirmed payments with Razorpay. Called by Vercel Cron with CRON_SECRET. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }
  const result = await reconcilePayments()
  return NextResponse.json({ ok: true, ...result })
}
