import { Check, CircleAlert, CircleCheck, ExternalLink } from "lucide-react"
import type { Metadata } from "next"
import { after } from "next/server"
import { SiteFooter } from "@/components/landing/site-footer"
import { AddCars } from "@/components/members/add-cars"
import { DriveSchedule } from "@/components/members/drive-schedule"
import { FranchiseSection } from "@/components/members/franchise"
import { LoginForm } from "@/components/members/login-form"
import { MemberHeader } from "@/components/members/member-header"
import { PayBalance } from "@/components/members/pay-balance"
import { VoucherCode } from "@/components/members/voucher-codes"
import { btn } from "@/components/ui/btn"
import { COMBO_NAME } from "@/lib/speedfest/bonuses"
import { CARS, CITIES, CONTACT, DRIVE, carNames, carsLabel, inr } from "@/lib/speedfest/catalog"
import { getConfig } from "@/lib/speedfest/config"
import { getMemberApplication } from "@/lib/speedfest/franchise"
import { getMemberEmail } from "@/lib/speedfest/members/auth"
import { getMemberView, type MemberView } from "@/lib/speedfest/members/booking"
import { reconcileInBackground } from "@/lib/speedfest/registrations"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Members | Turboride Speedfest", robots: { index: false } }

const LEADERBOARD_URL = `${CONTACT.gameUrl}/leaderboard.html`
const CARD = "flex flex-col gap-5 rounded-xl border bg-card p-5 sm:p-6"
const H3 = "text-lg font-semibold"
const H4 = "text-sm font-semibold tracking-wide uppercase"
const BADGE = "inline-flex h-6 w-fit shrink-0 items-center justify-center rounded-4xl border px-2.5 text-sm font-medium whitespace-nowrap"
const dateFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" })
const onDate = (iso: string | null) => (iso ? dateFmt.format(new Date(iso)) : "")

type SP = Promise<Record<string, string | string[] | undefined>>

function Eyebrow({ children, tone = "primary" }: { children: React.ReactNode; tone?: "primary" | "plain" }) {
  return <p className={cn("text-sm font-semibold tracking-widest uppercase", tone === "primary" ? "text-primary" : "text-foreground")}>{children}</p>
}

function Display({ as: As = "h2", children }: { as?: "h1" | "h2"; children: React.ReactNode }) {
  return <As className="font-display text-4xl leading-none font-extrabold text-balance break-words uppercase italic sm:text-5xl">{children}</As>
}

function Separator() {
  return <div role="separator" className="h-px w-full shrink-0 bg-border" />
}

export default async function MembersPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "")
  after(reconcileInBackground)
  const email = await getMemberEmail()

  if (!email) {
    const cfg = await getConfig()
    const justPaid = str("state") === "paid"
    return (
      <>
        <MemberHeader profile={null} />
        <main className="mx-auto flex max-w-md flex-col gap-8 px-4 py-12 sm:px-6 md:py-16">
          <div className="flex flex-col gap-3">
            <Eyebrow>Members area</Eyebrow>
            <Display as="h1">Log in</Display>
            <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
              Use the email you pre-registered with. We send you a one-time code, so there is no password to remember.
            </p>
          </div>
          {justPaid ? (
            <p role="status" className="rounded-lg bg-secondary px-4 py-3 leading-relaxed font-medium">
              Your payment is received. Log in to see your booking.
            </p>
          ) : null}
          <LoginForm next={str("b") ? `/members?b=${encodeURIComponent(str("b"))}` : "/members"} preRegLabel={`Hold your spot for ${inr(cfg.preRegPerCar)} per car`} />
        </main>
        <SiteFooter />
      </>
    )
  }

  const [view, franchiseApp] = await Promise.all([getMemberView(email, str("b") || null), getMemberApplication(email)])
  const b = view.booking
  const profile = b ? { regId: b.id, name: b.buyerName, email: b.buyerEmail, phone: b.buyerPhone, cityName: b.cityName } : null

  if (!b) {
    return (
      <>
        <MemberHeader profile={{ regId: "", name: email, email, phone: "", cityName: "" }} />
        <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-12 sm:px-6 md:py-16">
          <Eyebrow>Members area</Eyebrow>
          <Display as="h1">No booking yet</Display>
          <p className="text-lg leading-relaxed text-muted-foreground">
            We could not find a paid pre-registration for {email}. If you booked with another email, log out and log in with that one.
          </p>
          <a href="/#register" className={btn("primary", "h-12 w-fit px-6 text-base")}>
            Hold your spot
          </a>
        </main>
        <SiteFooter />
      </>
    )
  }

  const firstName = b.buyerName.split(" ")[0]
  const balancePaid = Boolean(b.balancePaidOn)
  // All 5 cars with the smaller first payment: one game code for the whole booking.
  const oneCode = b.gameCodeCount < b.cars.length
  const toGo = Math.max(0, view.entriesPerCity - view.city.filled)
  const discountPct = b.pricePerCar > 0 ? Math.round((b.discountPerCar / b.pricePerCar) * 100) : 0
  const n = b.cars.length
  const whose = b.isGift && b.recipientName ? `${b.recipientName.split(" ")[0]}'s` : "your"
  const subtitle = b.refunded
    ? `This booking in ${b.cityName} was refunded${b.refundAmount ? ` (${inr(b.refundAmount)})` : ""}.`
    : balancePaid
      ? `Your seats in ${b.cityName} are confirmed.`
      : `Your spot in ${b.cityName} is held.`

  return (
    <>
      <MemberHeader profile={profile} />
      <main>
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 md:py-14">
          <div className="flex max-w-2xl flex-col gap-3">
            <Eyebrow>Members area</Eyebrow>
            <Display as="h1">Welcome, {firstName}</Display>
            <p className="text-lg leading-relaxed text-pretty text-muted-foreground">{subtitle}</p>
            {view.bookings.length > 1 ? (
              <nav aria-label="Your bookings" className="flex flex-wrap items-center gap-2 pt-2">
                <span className="text-sm text-muted-foreground">Your bookings:</span>
                {view.bookings.map((x) => (
                  <a
                    key={x.id}
                    href={`/members?b=${encodeURIComponent(x.id)}`}
                    aria-current={x.id === b.id ? "page" : undefined}
                    className={cn(
                      "rounded-full border px-3 py-1 text-sm font-medium",
                      x.id === b.id ? "border-primary bg-band-primary text-foreground" : "hover:bg-muted",
                    )}
                  >
                    {x.cityName} · {carsLabel(x.carCount)}
                    {x.refunded ? " · refunded" : ""}
                  </a>
                ))}
              </nav>
            ) : null}
          </div>
          <PaymentNotice kind={str("pay")} state={str("state")} />
        </div>

        <section id="booking" aria-label="Your booking" className="scroll-mt-16 border-t bg-band-neutral">
          <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-12 sm:px-6 md:py-16">
            <div className="flex max-w-2xl flex-col gap-3">
              <Eyebrow tone="plain">Booking</Eyebrow>
              <Display>Your booking</Display>
              <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
                Your cars, what you have paid, what comes next, and how {b.cityName} is doing in the race to {view.entriesPerCity} entries.
              </p>
            </div>
            <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
              <div className="flex flex-col gap-6">
                <BookingSummary view={view} discountPct={discountPct} />
                {!b.refunded ? <PaymentSchedule view={view} toGo={toGo} /> : null}
                {!b.refunded ? (
                  <DriveSchedule
                    regId={b.id}
                    cityName={b.cityName}
                    whose={whose}
                    cars={b.cars.map((c) => ({ id: c.id, name: c.name, confirmed: c.confirmed }))}
                    balancePaid={balancePaid}
                    dates={view.schedule.dates}
                    today={view.schedule.today}
                    sessions={view.schedule.sessions}
                    sessionMinutes={view.schedule.sessionMinutes}
                    locationUrl={view.schedule.locationUrl}
                    mine={view.schedule.mine}
                    taken={view.schedule.taken}
                  />
                ) : null}
              </div>
              <CityRace view={view} toGo={toGo} />
            </div>
          </div>
        </section>

        {!b.refunded ? (
          <section id="game" aria-label="Racing game" className="scroll-mt-16 border-t bg-band-accent">
            <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-12 sm:px-6 md:py-16">
              <div className="flex max-w-2xl flex-col gap-3">
                <Eyebrow tone="plain">Racing game</Eyebrow>
                <Display>Turboride COINRUSH</Display>
                <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
                  Our online racing game. The top 10 scorers each win an iPhone 18 Pro Max.
                </p>
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                <figure className="overflow-hidden rounded-xl border bg-card">
                  <img
                    src="/speedfest/coin-rush-start.png"
                    alt="The COINRUSH start screen"
                    width={1344}
                    height={756}
                    loading="lazy"
                    className="aspect-video w-full object-cover"
                  />
                  <figcaption className="p-4 text-sm text-muted-foreground">The COINRUSH start screen. Drive fast, grab coins and dodge traffic.</figcaption>
                </figure>
                <figure className="overflow-hidden rounded-xl border bg-card">
                  <img
                    src="/speedfest/iphone-prize.png"
                    alt="A burgundy iPhone 18 Pro Max, the prize for the top 10 COINRUSH scorers"
                    width={1344}
                    height={756}
                    loading="lazy"
                    className="aspect-video w-full object-cover"
                  />
                  <figcaption className="p-4 text-sm text-muted-foreground">The prize. The top 10 scorers each win an iPhone 18 Pro Max.</figcaption>
                </figure>
              </div>
              <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
                <div className={CARD}>
                  <h3 className={H3}>Your voucher codes</h3>
                  <ul className="flex flex-col gap-3">
                    {(oneCode ? b.cars.filter((c) => c.gameCode) : b.cars).map((c, i) =>
                      c.gameCode ? (
                        <VoucherCode key={c.id} index={i} code={c.gameCode} />
                      ) : (
                        <li key={c.id} className="rounded-lg border px-4 py-3 text-muted-foreground">
                          {c.name}: your code is on its way.
                        </li>
                      ),
                    )}
                    {oneCode && !b.cars.some((c) => c.gameCode) ? (
                      <li className="rounded-lg border px-4 py-3 text-muted-foreground">Your code is on its way.</li>
                    ) : null}
                  </ul>
                  <p className="text-sm text-muted-foreground">
                    {oneCode ? "You get 1 voucher code with this booking." : "You get 1 voucher code for each car you register."}
                  </p>
                  <div className="flex flex-col gap-3">
                    <h4 className={H4}>How to play</h4>
                    <ol className="flex flex-col gap-2">
                      {[
                        `Open ${CONTACT.gameUrl.replace(/^https?:\/\//, "")}.`,
                        "Enter your voucher code to start playing.",
                        "Set your best score. The top 10 scorers each win an iPhone 18 Pro Max.",
                      ].map((t, i) => (
                        <li key={t} className="flex items-start gap-3">
                          <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full border bg-card text-sm font-semibold">
                            {i + 1}
                          </span>
                          {t}
                        </li>
                      ))}
                    </ol>
                  </div>
                  <a href={CONTACT.gameUrl} target="_blank" rel="noopener noreferrer" className={btn("primary", "h-12 px-6 text-base")}>
                    Play COINRUSH
                    <ExternalLink aria-hidden="true" data-icon="inline-end" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </div>
                <div className={CARD}>
                  <div className="flex flex-col gap-1">
                    <h3 className={H3}>Current leaderboard</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      See the top 10 scores on the live COINRUSH leaderboard.
                    </p>
                  </div>
                  <a href={LEADERBOARD_URL} target="_blank" rel="noopener noreferrer" className={btn("outline", "h-12 px-6 text-base")}>
                    Open the leaderboard
                    <ExternalLink aria-hidden="true" data-icon="inline-end" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        <FranchiseSection
          application={franchiseApp}
          defaults={{ name: b.buyerName, email: b.buyerEmail, phone: b.buyerPhone, city: b.cityId }}
          cities={CITIES.map((c) => ({ id: c.id, name: c.name }))}
          payState={str("pay") === "franchise" ? str("state") : ""}
        />
      </main>
      <SiteFooter />
    </>
  )
}

function PaymentNotice({ kind, state }: { kind: string; state: string }) {
  // The franchise section shows its own payment result.
  if (!state || kind === "franchise") return null
  const what = kind === "addon" ? "Your cars are added" : kind === "balance" ? "Second payment received" : "Payment received"
  if (state === "paid") {
    return (
      <p role="status" className="mt-6 flex max-w-2xl items-start gap-3 rounded-lg border bg-card px-4 py-3 leading-relaxed font-medium">
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
        {what}. We have emailed you the details.
      </p>
    )
  }
  return (
    <p role="status" className="mt-6 flex max-w-2xl items-start gap-3 rounded-lg border bg-card px-4 py-3 leading-relaxed font-medium">
      <CircleAlert className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
      {state === "failed"
        ? "The payment did not go through, and nothing was charged. You can try again below."
        : "We are still confirming your payment with the bank. This page shows it as soon as it is confirmed, usually within a few minutes."}
    </p>
  )
}

function BookingSummary({ view, discountPct }: { view: MemberView; discountPct: number }) {
  const b = view.booking!
  const n = b.cars.length
  const open = b.openPayment?.kind === "addon" ? b.openPayment : null
  return (
    <div className={CARD}>
      <h3 className={H3}>Booking summary</h3>
      <dl className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-4">
          <dt className="shrink-0 text-muted-foreground">City</dt>
          <dd className="text-right font-medium break-words">{b.cityName}</dd>
        </div>
        {b.isGift && b.recipientName ? (
          <div className="flex items-baseline justify-between gap-4">
            <dt className="shrink-0 text-muted-foreground">Driver</dt>
            <dd className="text-right font-medium break-words">{b.recipientName} (a gift)</dd>
          </div>
        ) : null}
        <div className="flex items-baseline justify-between gap-4">
          <dt className="shrink-0 text-muted-foreground">Reference</dt>
          <dd className="text-right font-medium">{b.id}</dd>
        </div>
      </dl>
      <Separator />
      <div className="flex flex-col gap-3">
        <h4 className={H4}>
          Your cars ({n} of {CARS.length})
        </h4>
        <ul className="flex flex-col gap-3">
          {b.cars.map((c) => (
            <li key={c.id} className="flex items-center gap-3">
              <img src={c.image} alt="" width={64} height={40} loading="lazy" className="aspect-[16/10] w-16 shrink-0 rounded-md object-cover" />
              <div className="flex min-w-0 flex-col">
                <p className="font-medium">{c.name}</p>
                <p className="text-sm text-muted-foreground">
                  {b.lapsPerCar} laps · {b.lapsPerCar * DRIVE.lapKm} km
                </p>
              </div>
            </li>
          ))}
        </ul>
        {!b.refunded && n < CARS.length ? (
          <div className="flex flex-col gap-3">
            <AddCars
              regId={b.id}
              cityName={b.cityName}
              addable={view.addable}
              closedReason={view.addClosedReason}
              pricePerCar={b.pricePerCar}
              discountPerCar={b.discountPerCar}
              addCar={b.addCar}
              secondPaid={Boolean(b.balancePaidOn)}
              entriesPerCar={view.entriesPerCar}
              entriesPerCity={view.entriesPerCity}
              gstPercent={view.gstPercent}
              openPayment={open ? { url: open.url, carNames: carNames(open.carIds) } : null}
            />
          </div>
        ) : null}
      </div>
      <Separator />
      <div className="flex flex-col gap-3">
        <h4 className={H4}>What is included</h4>
        <ul className="flex flex-col gap-2">
          {[
            `${b.lapsPerCar} laps in ${n === 1 ? "your car" : `each of your ${carsLabel(n)}`} (${n * b.lapsPerCar * DRIVE.lapKm} km)`,
            "Free photoshoot",
            b.gameCodeCount < n ? "1 COINRUSH game code" : `${n} COINRUSH game code${n === 1 ? "" : "s"} (1 per car)`,
          ].map((t) => (
            <li key={t} className="flex items-start gap-3">
              <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
              {t}
            </li>
          ))}
        </ul>
      </div>
      {b.bonuses.length ? (
        <>
          <Separator />
          <div className="flex flex-col gap-3">
            <h4 className={H4}>Your bonuses</h4>
            <ul className="flex flex-col gap-2">
              {b.bonuses.map((t) => (
                <li key={t} className="flex items-start gap-3">
                  <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : null}
      <Separator />
      <div className="flex flex-col gap-3">
        <h4 className={H4}>Your price</h4>
        <dl className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-muted-foreground">
              Original price{" "}
              <span className="whitespace-nowrap">
                ({carsLabel(n)} × {b.lapsPerCar} laps)
              </span>
            </dt>
            <dd className="font-medium whitespace-nowrap tabular-nums">{inr(n * b.pricePerCar)}</dd>
          </div>
          {b.discountPerCar > 0 ? (
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted-foreground">
                Early Bird Discount <span className="whitespace-nowrap">({discountPct}%)</span>
              </dt>
              <dd className="font-medium whitespace-nowrap tabular-nums">− {inr(n * b.discountPerCar)}</dd>
            </div>
          ) : null}
          {b.comboDiscount > 0 ? (
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted-foreground">
                {COMBO_NAME} <span className="whitespace-nowrap">(extra {b.comboPercent}%)</span>
              </dt>
              <dd className="font-medium whitespace-nowrap tabular-nums">− {inr(b.comboDiscount)}</dd>
            </div>
          ) : null}
        </dl>
        <div className="flex items-baseline justify-between gap-4">
          <div className="flex flex-col">
            <p className="font-semibold">Total price</p>
            <p className="text-sm text-muted-foreground">Including {view.gstPercent}% GST</p>
          </div>
          <p className="text-xl font-semibold whitespace-nowrap tabular-nums">{inr(b.total)}</p>
        </div>
      </div>
    </div>
  )
}

function PaymentSchedule({ view, toGo }: { view: MemberView; toGo: number }) {
  const b = view.booking!
  const paid = Boolean(b.balancePaidOn)
  const due = view.city.full
  const forOneCar = b.gameCodeCount < b.cars.length
  const preCars = b.preRegPerCar > 0 ? Math.round(b.preRegAmount / b.preRegPerCar) : b.cars.length
  const three = b.eventDayAmount > 0
  const settled = paid && (!three || Boolean(b.eventDayPaidOn))
  const resume = b.openPayment?.kind === "balance" ? b.openPayment.url : null
  return (
    <div className={CARD}>
      <div className="flex flex-col gap-1">
        <h3 className={H3}>Payment schedule</h3>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {three
            ? `Three payments including ${view.gstPercent}% GST: pre-register today, pay ${b.secondPercent}% when your city fills, and settle the balance on event day.`
            : `Two payments, both including ${view.gstPercent}% GST. Nothing to pay on event day.`}
        </p>
      </div>
      <ol className="flex flex-col divide-y rounded-lg border">
        <li className="flex flex-col gap-3 p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <p className="flex flex-wrap items-center gap-2 font-semibold">
                Pre-registration
                <span className={cn(BADGE, "border-transparent bg-secondary text-secondary-foreground")}>Paid</span>
              </p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {forOneCar ? "" : `${carsLabel(preCars)} × ${inr(b.preRegPerCar)}. `}
                {b.preRegPaidOn ? `Paid on ${onDate(b.preRegPaidOn)}` : ""}
              </p>
            </div>
            <p className="font-semibold whitespace-nowrap tabular-nums">{inr(b.preRegAmount)}</p>
          </div>
        </li>
        <li className="flex flex-col gap-3 p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <p className="flex flex-wrap items-center gap-2 font-semibold">
                {three ? `City-fill payment (${b.secondPercent}%)` : "Second payment (balance)"}
                {paid ? (
                  <span className={cn(BADGE, "border-transparent bg-secondary text-secondary-foreground")}>Paid</span>
                ) : due ? (
                  <span className={cn(BADGE, "border-transparent bg-primary text-primary-foreground")}>Due now</span>
                ) : (
                  <span className={cn(BADGE, "border-border bg-card text-muted-foreground")}>Upcoming</span>
                )}
              </p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {paid
                  ? `Paid on ${onDate(b.balancePaidOn)}`
                  : due
                    ? `${b.cityName} has filled its ${view.entriesPerCity} entries. Pay ${three ? "this" : "the balance"} to confirm your seats.`
                    : `Due when ${b.cityName} fills its ${view.entriesPerCity} entries. ${toGo} to go.`}
              </p>
            </div>
            <p className="font-semibold whitespace-nowrap tabular-nums">{inr(b.balanceAmount)}</p>
          </div>
          {!paid && view.balance.payable ? (
            <PayBalance regId={b.id} primary={due} label={`${due ? "Pay" : "Pre-pay"} ${inr(b.balanceAmount)}`} resumeUrl={resume} />
          ) : null}
          {!paid && !view.balance.payable && view.balance.reason ? (
            <p className="text-sm leading-relaxed text-muted-foreground">{view.balance.reason}</p>
          ) : null}
        </li>
        {three ? (
          <li className="flex flex-col gap-3 p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  Event-day balance
                  {b.eventDayPaidOn ? (
                    <span className={cn(BADGE, "border-transparent bg-secondary text-secondary-foreground")}>Paid</span>
                  ) : (
                    <span className={cn(BADGE, "border-border bg-card text-muted-foreground")}>Upcoming</span>
                  )}
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {b.eventDayPaidOn
                    ? `Paid on ${onDate(b.eventDayPaidOn)}`
                    : `Due on event day${paid ? "" : " after the city-fill payment"}. Pay by UPI at the venue.`}
                </p>
              </div>
              <p className="font-semibold whitespace-nowrap tabular-nums">{inr(b.eventDayAmount)}</p>
            </div>
          </li>
        ) : null}
      </ol>
      {settled ? (
        <p role="status" className="leading-relaxed font-medium">
          {three ? "Balance" : "Second payment"} received. You have paid {inr(b.total)} in full.
        </p>
      ) : paid ? (
        <p role="status" className="leading-relaxed font-medium">
          City-fill payment received. Your seats are confirmed.
        </p>
      ) : null}
    </div>
  )
}

function CityRace({ view, toGo }: { view: MemberView; toGo: number }) {
  const b = view.booking!
  const pct = (x: number, of: number) => `${Math.min(100, Math.round((x / Math.max(1, of)) * 100))}%`
  return (
    <div className={CARD}>
      <h3 className={H3}>City race</h3>
      <div className="flex flex-col gap-3 rounded-lg bg-accent/20 p-4">
        <div className="flex items-center gap-4">
          <p className="font-display text-5xl leading-none font-extrabold text-primary italic">
            <span className="sr-only">Position </span>P{view.city.rank}
          </p>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="flex flex-wrap items-center gap-2 text-lg font-semibold">
              {b.cityName}
              <span className={cn(BADGE, "border-transparent bg-accent text-accent-foreground")}>Your city</span>
            </p>
            <p className="text-muted-foreground">
              {view.city.filled} of {view.entriesPerCity} entries filled. {toGo > 0 ? `${toGo} to go.` : "Full."}
            </p>
          </div>
        </div>
        <span aria-hidden="true" className="h-3 overflow-hidden rounded-full bg-card">
          <span className="block h-full rounded-full bg-primary" style={{ width: pct(view.city.filled, view.entriesPerCity) }} />
        </span>
      </div>
      <div className="flex flex-col gap-2">
        <h4 className={H4}>Cars in {b.cityName}</h4>
        <ul className="flex flex-col">
          {CARS.map((car) => {
            const mine = b.cars.some((c) => c.id === car.id)
            const filled = Math.min(view.city.perCar[car.id] ?? 0, view.entriesPerCar)
            return (
              <li
                key={car.id}
                className={cn(
                  "grid grid-cols-[1fr_3.25rem] items-center gap-x-3 gap-y-1 rounded-md px-2 py-2 sm:grid-cols-[11.5rem_1fr_3.25rem]",
                  mine && "bg-accent/20 font-semibold",
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate">{car.name}</span>
                  {mine ? <span className="inline-flex h-5 shrink-0 items-center rounded-4xl bg-accent px-2 text-xs font-medium text-accent-foreground">Yours</span> : null}
                </span>
                <span aria-hidden="true" className="order-last col-span-2 h-2 overflow-hidden rounded-full bg-muted sm:order-none sm:col-span-1">
                  <span className={cn("block h-full rounded-full", mine ? "bg-primary" : "bg-foreground")} style={{ width: pct(filled, view.entriesPerCar) }} />
                </span>
                <span className="text-right tabular-nums">
                  {filled}
                  <span className="font-normal text-muted-foreground">/{view.entriesPerCar}</span>
                </span>
              </li>
            )
          })}
        </ul>
        <p className="text-sm text-muted-foreground">
          {b.cityName} is full when every car has all {view.entriesPerCar} entries taken.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <h4 className={H4}>All cities</h4>
        <ol className="flex flex-col">
          {view.ranking.map((c, i) => {
            const mine = c.id === b.cityId
            return (
              <li
                key={c.id}
                className={cn("grid grid-cols-[2.5rem_1fr_4.5rem] items-center gap-3 rounded-md px-2 py-2 sm:grid-cols-[2.5rem_7rem_1fr_4.5rem]", mine && "bg-accent/20 font-semibold")}
              >
                <span className="font-display text-xl leading-none font-extrabold italic">
                  <span className="sr-only">Position </span>P{i + 1}
                </span>
                <span>
                  {c.name}
                  {mine ? <span className="sr-only"> (your city)</span> : null}
                </span>
                <span aria-hidden="true" className="order-last col-span-3 h-2 overflow-hidden rounded-full bg-muted sm:order-none sm:col-span-1">
                  <span className={cn("block h-full rounded-full", mine ? "bg-primary" : "bg-foreground")} style={{ width: pct(c.filled, view.entriesPerCity) }} />
                </span>
                <span className="text-right tabular-nums">
                  {c.filled}
                  <span className="font-normal text-muted-foreground">/{view.entriesPerCity}</span>
                </span>
              </li>
            )
          })}
        </ol>
        <p className="text-sm text-muted-foreground">The first city to fill all {view.entriesPerCity} entries hosts the first Speedfest.</p>
      </div>
    </div>
  )
}
