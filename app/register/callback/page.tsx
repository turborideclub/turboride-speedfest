import { ArrowRight, Check, CircleAlert, CircleCheck, Loader2 } from "lucide-react"
import type { Metadata } from "next"
import { createHash } from "node:crypto"
import { TrackPurchase } from "@/components/analytics/track-purchase"
import { SiteFooter } from "@/components/landing/site-footer"
import { AutoRefresh } from "@/components/register/auto-refresh"
import { SimpleHeader } from "@/components/register/simple-header"
import { btn } from "@/components/ui/btn"
import { CARS, CONTACT, carNames, inr } from "@/lib/speedfest/catalog"
import { getConfig } from "@/lib/speedfest/config"
import { settlePayment } from "@/lib/speedfest/registrations"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Payment | Turboride Speedfest", robots: { index: false } }

function Heading({ eyebrow, title, lead }: { eyebrow: string; title: string; lead?: string }) {
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <p className="text-sm font-semibold tracking-widest text-primary uppercase">{eyebrow}</p>
      <h1 className="font-display text-4xl leading-none font-extrabold text-balance break-words uppercase italic sm:text-5xl">{title}</h1>
      {lead ? <p className="text-lg leading-relaxed text-pretty text-muted-foreground">{lead}</p> : null}
    </div>
  )
}

export default async function CallbackPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const ref = typeof sp.ref === "string" ? sp.ref : ""
  const paymentId = typeof sp.razorpay_payment_id === "string" ? sp.razorpay_payment_id : null

  const [result, cfg] = await Promise.all([
    ref ? settlePayment(ref, { paymentId }).catch((err) => {
      console.error("[speedfest] callback settle error:", err)
      return { state: "pending" as const, registration: null }
    }) : Promise.resolve({ state: "unknown" as const, registration: null }),
    getConfig(),
  ])
  const reg = result.registration
  const entriesPerCity = cfg.entriesPerCar * CARS.length

  let body: React.ReactNode
  if (result.state === "paid" && reg) {
    const firstName = (reg.isGift ? reg.buyerName : reg.buyerName).split(" ")[0]
    // All 5 cars with the smaller first payment: one code for the whole booking.
    const oneCode = reg.gameCodeCount < reg.cars.length
    body = (
      <div role="status" className="mx-auto flex w-full max-w-2xl flex-col gap-8">
        {/* The reference opens this page, so analytics only gets a masked id made from it. */}
        <TrackPurchase
          id={createHash("sha256").update(reg.id).digest("hex").slice(0, 16)}
          value={reg.preReg}
          items={reg.cars.map((c) => ({ item_id: c.id, item_name: c.name, quantity: 1 }))}
        />
        <Heading
          eyebrow="Payment successful"
          title={`You are on the grid, ${firstName}`}
          lead={`${reg.cityName} now has ${reg.filled}/${entriesPerCity} entries filled.`}
        />
        <div className="flex flex-col gap-6 rounded-xl border bg-card p-5 sm:p-8">
          <div className="flex items-start gap-3">
            <CircleCheck className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <p className="text-lg font-semibold">{inr(reg.preReg)} received</p>
              <p className="leading-relaxed break-words text-muted-foreground">
                Your spot in {reg.cityName} is held for the {carNames(reg.cars.map((c) => c.id))}
                {reg.isGift && reg.recipientName ? `, as a gift for ${reg.recipientName}` : ""}. Next: {inr(reg.balance)}
                {reg.secondPercent ? ` (${reg.secondPercent}%)` : ""} when {reg.cityName} fills its {entriesPerCity} entries
                {reg.eventDay > 0 ? `, then ${inr(reg.eventDay)} on event day` : ""}. We will email {reg.buyerEmail} when it does.
              </p>
              <p className="text-sm text-muted-foreground">Reference: {reg.id}</p>
            </div>
          </div>
          {reg.bonuses.length ? (
            <div className="flex flex-col gap-2 rounded-lg border border-primary bg-band-primary p-4">
              <p className="font-semibold">
                {reg.bonuses.length} {reg.bonuses.length === 1 ? "bonus" : "bonuses"} locked in
              </p>
              <ul className="flex flex-col gap-1">
                {reg.bonuses.map((x) => (
                  <li key={x} className="flex items-start gap-3">
                    <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                    {x}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="flex flex-col gap-4 rounded-lg bg-secondary p-4">
            <div className="flex flex-col gap-2">
              <p className="font-semibold">Your COINRUSH game code{reg.gameCodeCount === 1 ? "" : "s"}</p>
              <ul className="flex flex-col gap-1">
                {reg.cars.map((c) =>
                  c.gameCode || !oneCode ? (
                    <li key={c.id} className="flex items-baseline justify-between gap-4">
                      <span className="text-muted-foreground">{oneCode ? "Game code" : c.name}</span>
                      <span className="font-mono font-semibold tracking-wide">{c.gameCode ?? "Issued shortly"}</span>
                    </li>
                  ) : null,
                )}
                {oneCode && !reg.cars.some((c) => c.gameCode) ? <li>Issued shortly</li> : null}
              </ul>
              <p className="text-sm leading-relaxed text-muted-foreground">
                We have emailed your confirmation and codes to {reg.buyerEmail}.
              </p>
            </div>
            <a className={btn("primary", "h-12 px-6 text-base")} href={CONTACT.gameUrl} target="_blank" rel="noopener noreferrer">
              Play COINRUSH
              <ArrowRight aria-hidden="true" data-icon="inline-end" />
            </a>
          </div>
        </div>
      </div>
    )
  } else if (result.state === "failed") {
    body = (
      <div role="status" className="mx-auto flex w-full max-w-2xl flex-col gap-8">
        <Heading eyebrow="Payment not completed" title="Your spot is not held yet" lead="The payment did not go through, so nothing was charged." />
        <div className="flex flex-col gap-4 rounded-xl border bg-card p-5 sm:p-8">
          <div className="flex items-start gap-3">
            <CircleAlert className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden="true" />
            <p className="leading-relaxed text-muted-foreground">
              If money left your account, it will be refunded automatically by your bank. Questions? WhatsApp us on {CONTACT.phoneLabel}.
            </p>
          </div>
          <a className={btn("primary", "h-12 px-6 text-base")} href={reg ? `/register?city=${reg.cityId}` : "/#register"}>
            Try again
            <ArrowRight aria-hidden="true" data-icon="inline-end" />
          </a>
        </div>
      </div>
    )
  } else if (result.state === "pending" && ref) {
    body = (
      <div role="status" className="mx-auto flex w-full max-w-2xl flex-col gap-8">
        <AutoRefresh />
        <Heading eyebrow="Confirming payment" title="Hold on a moment" lead="We are confirming your payment with the bank. This page updates on its own." />
        <div className="flex items-start gap-3 rounded-xl border bg-card p-5 sm:p-8">
          <Loader2 className="mt-0.5 size-6 shrink-0 animate-spin text-primary" aria-hidden="true" />
          <p className="leading-relaxed text-muted-foreground">
            If you completed the payment, your spot is safe: we confirm every payment, and you will get an email as soon as it is done.
            Questions? WhatsApp us on {CONTACT.phoneLabel} with reference {ref}.
          </p>
        </div>
      </div>
    )
  } else {
    body = (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
        <Heading eyebrow="Pre-register" title="We could not find that payment" lead="Start again from the city list." />
        <a className={btn("primary", "h-12 px-6 text-base")} href="/#register">
          Choose your city
          <ArrowRight aria-hidden="true" data-icon="inline-end" />
        </a>
      </div>
    )
  }

  return (
    <>
      <SimpleHeader backHref="/" />
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">{body}</main>
      <SiteFooter />
    </>
  )
}
