import { redirect } from "next/navigation"
import { settlePayment } from "@/lib/speedfest/registrations"

export const dynamic = "force-dynamic"

/**
 * Razorpay sends the member back here after a second payment, adding cars or the franchise EOI fee. We confirm the
 * payment server-to-server, then show the booking with the result.
 */
export default async function MembersCallback({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const ref = typeof sp.ref === "string" ? sp.ref : ""
  const paymentId = typeof sp.razorpay_payment_id === "string" ? sp.razorpay_payment_id : null
  const r = ref
    ? await settlePayment(ref, { paymentId }).catch((err) => {
        console.error("[speedfest] members callback settle error:", err)
        return { state: "pending" as const, registration: null, kind: undefined }
      })
    : { state: "unknown" as const, registration: null, kind: undefined }
  const q = new URLSearchParams()
  if (r.registration) q.set("b", r.registration.id)
  if (r.kind) q.set("pay", r.kind)
  if (r.state !== "unknown") q.set("state", r.state)
  redirect(`/members${q.size ? `?${q}` : ""}#${r.kind === "franchise" ? "franchise" : "booking"}`)
}
