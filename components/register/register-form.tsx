"use client"

import { ArrowRight, Bell, BellOff, Check, Gift, Loader2, ShieldAlert, ShieldCheck, User } from "lucide-react"
import { useState, useTransition } from "react"
import { startPreRegistration } from "@/app/actions/register"
import { btn, INPUT, LABEL } from "@/components/ui/btn"
import { CARS, DRIVE, KM_PER_CAR, carsLabel, inr, inrK } from "@/lib/speedfest/catalog"
import { quote, type PriceConfig } from "@/lib/speedfest/pricing"
import { cn } from "@/lib/utils"

export type CarAvailability = { id: string; left: number; paused: boolean }

type Props = {
  city: { id: string; name: string; filled: number }
  cars: CarAvailability[]
  price: PriceConfig & { gstPercent: number }
  entriesPerCar: number
  entriesPerCity: number
  daysToFill: number
  giftingEnabled: boolean
}

const RADIO_CARD =
  "flex cursor-pointer items-center gap-3 rounded-lg border border-input bg-card px-4 py-3 font-medium has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
const RADIO_DOT = "size-4 shrink-0 rounded-full border border-input bg-card peer-checked:border-5 peer-checked:border-primary"
const CHECK_BOX =
  "relative flex size-5 shrink-0 items-center justify-center rounded-[4px] border border-input transition-colors peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground"
const DESC = "text-left text-sm leading-normal font-normal text-muted-foreground"

function PhoneInput(props: { id: string; value: string; onChange: (v: string) => void; hint?: string; invalid?: boolean }) {
  return (
    <div className="flex gap-2">
      <span aria-hidden="true" className="flex h-11 shrink-0 items-center rounded-lg border border-input bg-secondary px-3 text-foreground">
        +91
      </span>
      <input
        id={props.id}
        type="tel"
        inputMode="numeric"
        autoComplete={props.id.startsWith("driver") ? "tel-national" : "off"}
        maxLength={10}
        aria-describedby={props.hint}
        aria-invalid={props.invalid || undefined}
        className={INPUT}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value.replace(/\D/g, "").slice(0, 10))}
      />
    </div>
  )
}

export function RegisterForm({ city, cars, price, entriesPerCar, entriesPerCity, daysToFill, giftingEnabled }: Props) {
  const [picked, setPicked] = useState<string[]>([])
  const [forWhom, setForWhom] = useState<"self" | "gift">("self")
  const [license, setLicense] = useState(false)
  const [automatic, setAutomatic] = useState(false)
  const [buyer, setBuyer] = useState({ name: "", email: "", phone: "" })
  const [recipient, setRecipient] = useState({ name: "", email: "", phone: "" })
  const [notify, setNotify] = useState(true)
  const [serverError, setServerError] = useState<string | null>(null)
  const [tried, setTried] = useState(false)
  const [pending, startTransition] = useTransition()

  const isGift = giftingEnabled && forWhom === "gift"
  const q = quote(picked.length, price)
  const one = quote(1, price)
  const eligible = license && automatic
  const pickedCars = CARS.filter((c) => picked.includes(c.id))

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : CARS.filter((c) => p.includes(c.id) || c.id === id).map((c) => c.id)))

  const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())
  const phoneOk = (v: string) => /^[6-9]\d{9}$/.test(v)
  const nameOk = (v: string) => v.trim().length >= 2

  function validate(): string | null {
    if (picked.length === 0) return "Pick at least one car to continue."
    if (!eligible) return "Confirm both eligibility points to continue."
    if (!nameOk(buyer.name)) return "Enter your full name."
    if (!emailOk(buyer.email)) return "Enter a valid email address."
    if (!phoneOk(buyer.phone)) return "Enter a valid 10-digit Indian mobile number."
    if (isGift) {
      if (!nameOk(recipient.name)) return "Enter the recipient's full name."
      if (!emailOk(recipient.email)) return "Enter a valid email address for the recipient."
      if (!phoneOk(recipient.phone)) return "Enter a valid 10-digit mobile number for the recipient."
    }
    return null
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setTried(true)
    setServerError(null)
    if (validate()) return
    startTransition(async () => {
      const res = await startPreRegistration({
        city: city.id,
        cars: picked,
        isGift,
        buyer,
        recipient: isGift ? recipient : undefined,
        notifyRecipient: isGift ? notify : false,
        eligibility: { license, automatic },
      })
      if (res.ok) {
        window.location.assign(res.redirectUrl)
      } else {
        setServerError(res.error)
      }
    })
  }

  // Client errors update live as the buyer fixes the form; server errors clear on the next submit.
  const error = (tried ? validate() : null) ?? serverError

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-8">
      <div className="flex max-w-2xl flex-col gap-3">
        <p className="text-sm font-semibold tracking-widest text-primary uppercase">Pre-register</p>
        <h1 className="font-display text-4xl leading-none font-extrabold text-balance break-words uppercase italic sm:text-5xl">
          Complete your sign-up
        </h1>
        <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
          Choose the cars you want to drive in {city.name}, confirm your eligibility and add your details. {inr(price.preRegPerCar)} per car
          holds your spot today.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_24rem] lg:grid-rows-[auto_1fr] lg:items-start">
        <div className="flex flex-col gap-10">
          {/* Cars */}
          <section aria-labelledby="cars-heading" className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="cars-heading" className="text-2xl font-semibold">
                Choose your cars
              </h2>
              <p className="leading-relaxed text-muted-foreground">
                Pick 1 to {CARS.length}. Each car is {DRIVE.lapsPerCar} laps for {inr(price.pricePerCar)}.
                {price.discountPercent > 0 ? ` ${price.discountPercent}% Early Bird Discount if you register today.` : ""} Every car has{" "}
                {entriesPerCar} entries in {city.name}.
              </p>
            </div>
            <ul className="flex flex-col gap-3">
              {CARS.map((car) => {
                const a = cars.find((x) => x.id === car.id) ?? { id: car.id, left: 0, paused: true }
                const unavailable = a.paused || a.left <= 0
                const checked = picked.includes(car.id)
                const pct = entriesPerCar > 0 ? Math.min(100, ((entriesPerCar - a.left) / entriesPerCar) * 100) : 100
                return (
                  <li key={car.id}>
                    <label
                      className={cn(
                        "flex w-full cursor-pointer gap-3 rounded-lg border bg-card p-3 hover:bg-muted/50 has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/50 sm:gap-4 sm:p-4",
                        checked && "border-primary bg-primary/5",
                        unavailable && "cursor-not-allowed opacity-60 hover:bg-card",
                      )}
                    >
                      <span className="flex items-center gap-3 sm:gap-4">
                        <input
                          type="checkbox"
                          className="peer sr-only"
                          name={`car-${car.id}`}
                          checked={checked}
                          disabled={unavailable}
                          aria-describedby="car-pick-status"
                          onChange={() => toggle(car.id)}
                        />
                        <span aria-hidden="true" className={CHECK_BOX}>
                          {checked ? <Check className="size-3.5" /> : null}
                        </span>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img alt="" loading="lazy" width={1344} height={756} className="aspect-[16/10] w-20 shrink-0 rounded-md object-cover sm:w-36" src={car.image} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-2 self-center leading-snug">
                        <span className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                          <span className="flex flex-col gap-1">
                            <span className="font-display text-2xl leading-none font-bold uppercase italic">{car.name}</span>
                            <span className="text-sm font-normal text-muted-foreground">
                              {car.engine} · {DRIVE.lapsPerCar} laps · {KM_PER_CAR} km
                            </span>
                          </span>
                          <span className="text-lg font-semibold whitespace-nowrap tabular-nums">{inr(price.pricePerCar)}</span>
                        </span>
                        <span className="flex items-center gap-3">
                          <span aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
                            <span className="block h-full rounded-full bg-foreground" style={{ width: `${pct}%` }} />
                          </span>
                          <span className="text-sm font-normal whitespace-nowrap text-muted-foreground">
                            {a.paused ? "Paused" : a.left <= 0 ? "Full" : `${a.left} of ${entriesPerCar} left`}
                          </span>
                        </span>
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
            <div
              id="car-pick-status"
              role="status"
              className={cn(
                "flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-lg border px-4 py-3",
                picked.length ? "border-border bg-secondary" : "border-accent bg-accent/20",
              )}
            >
              {picked.length ? (
                <>
                  <p className="font-semibold">
                    {carsLabel(picked.length)} picked{" "}
                    <span className="font-normal whitespace-nowrap text-muted-foreground">
                      · {picked.length * DRIVE.lapsPerCar} laps · {picked.length * KM_PER_CAR} km
                    </span>
                  </p>
                  <p className="flex items-baseline gap-2 whitespace-nowrap">
                    {q.discount > 0 ? (
                      <s className="text-sm text-muted-foreground">
                        <span className="sr-only">Was </span>
                        {inr(q.listPrice)}
                      </s>
                    ) : null}
                    <span className="text-lg font-semibold tabular-nums">{inr(q.total)}</span>
                    <span className="text-sm text-muted-foreground">including GST</span>
                  </p>
                </>
              ) : (
                <p className="font-medium">Pick at least one car to continue.</p>
              )}
            </div>
          </section>

          {/* Eligibility */}
          <section aria-labelledby="eligibility-heading" className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="eligibility-heading" className="text-2xl font-semibold">
                Are you eligible to drive?
              </h2>
              <p className="leading-relaxed text-muted-foreground">Confirm the basics before we hold your spot.</p>
            </div>
            {giftingEnabled ? (
              <div className="rounded-xl bg-secondary p-4">
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-1.5 text-base font-semibold">Who is this experience for?</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className={RADIO_CARD}>
                      <input type="radio" className="peer sr-only" name="purchase-for" value="self" checked={forWhom === "self"} onChange={() => setForWhom("self")} />
                      <span aria-hidden="true" className={RADIO_DOT} />
                      <User className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      I&apos;m buying this for myself
                    </label>
                    <label className={RADIO_CARD}>
                      <input type="radio" className="peer sr-only" name="purchase-for" value="gift" checked={forWhom === "gift"} onChange={() => setForWhom("gift")} />
                      <span aria-hidden="true" className={RADIO_DOT} />
                      <Gift className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      I&apos;m buying this as a gift
                    </label>
                  </div>
                </fieldset>
              </div>
            ) : null}
            <p
              id="eligibility-status"
              role="status"
              className={cn(
                "flex items-center gap-3 rounded-lg border px-4 py-3 font-medium",
                eligible ? "border-border bg-secondary" : "border-accent bg-accent/20",
              )}
            >
              {eligible ? (
                <ShieldCheck className="size-5 shrink-0 text-primary" aria-hidden="true" />
              ) : (
                <ShieldAlert className="size-5 shrink-0" aria-hidden="true" />
              )}
              {eligible ? "Eligibility confirmed. You are good to go." : "Eligibility pending: confirm both to continue."}
            </p>
            <div className="flex flex-col gap-3">
              {[
                {
                  key: "license",
                  value: license,
                  set: setLicense,
                  text: isGift ? "The driver holds a valid LMV driving license (1+ years)" : "I hold a valid LMV driving license (1+ years)",
                },
                {
                  key: "automatic",
                  value: automatic,
                  set: setAutomatic,
                  text: isGift ? "The driver knows how to drive an automatic car" : "I know how to drive an automatic car",
                },
              ].map((item) => (
                <label key={item.key} className="flex w-full cursor-pointer items-center gap-3 rounded-lg border bg-card p-3 hover:bg-muted/50 has-checked:border-primary has-checked:bg-primary/5 has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    name={`eligibility-${item.key}`}
                    checked={item.value}
                    aria-describedby="eligibility-status"
                    onChange={(e) => item.set(e.target.checked)}
                  />
                  <span aria-hidden="true" className={CHECK_BOX}>
                    {item.value ? <Check className="size-3.5" /> : null}
                  </span>
                  <span className="text-base font-medium">{item.text}</span>
                </label>
              ))}
            </div>
          </section>

          {/* Checkout */}
          <section aria-labelledby="checkout-heading" className="flex flex-col gap-6 rounded-xl border bg-card p-5 sm:p-8">
            <div className="flex flex-col gap-1">
              <h2 id="checkout-heading" className="text-2xl font-semibold">
                Checkout
              </h2>
              <p className="leading-relaxed text-muted-foreground">
                {isGift ? "Your details, and who the gift is for." : "Tell us who to hold the spot for."}
              </p>
            </div>
            <fieldset className="flex flex-col gap-4">
              <legend className="mb-1.5 text-lg font-semibold">Your details</legend>
              <div className="flex w-full flex-col gap-5">
                <div className="flex w-full flex-col gap-2">
                  <label className={LABEL} htmlFor="driver-name">
                    Full name
                  </label>
                  <input
                    id="driver-name"
                    autoComplete="name"
                    maxLength={60}
                    className={INPUT}
                    value={buyer.name}
                    aria-invalid={(tried && !nameOk(buyer.name)) || undefined}
                    onChange={(e) => setBuyer({ ...buyer, name: e.target.value })}
                  />
                </div>
                <div className="grid gap-5 sm:grid-cols-2 sm:items-start">
                  <div className="flex w-full flex-col gap-2">
                    <label className={LABEL} htmlFor="driver-email">
                      Email address
                    </label>
                    <input
                      id="driver-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      maxLength={120}
                      aria-describedby="driver-email-hint"
                      className={INPUT}
                      value={buyer.email}
                      aria-invalid={(tried && !emailOk(buyer.email)) || undefined}
                      onChange={(e) => setBuyer({ ...buyer, email: e.target.value })}
                    />
                    <p className={DESC} id="driver-email-hint">
                      We email you when {city.name} fills its {entriesPerCity} entries.
                    </p>
                  </div>
                  <div className="flex w-full flex-col gap-2">
                    <label className={LABEL} htmlFor="driver-mobile">
                      Phone number
                    </label>
                    <PhoneInput
                      id="driver-mobile"
                      hint="driver-mobile-hint"
                      value={buyer.phone}
                      invalid={tried && !phoneOk(buyer.phone)}
                      onChange={(v) => setBuyer({ ...buyer, phone: v })}
                    />
                    <p className={DESC} id="driver-mobile-hint">
                      10-digit Indian mobile number.
                    </p>
                  </div>
                </div>
              </div>
            </fieldset>

            {isGift ? (
              <>
                <div role="separator" aria-orientation="horizontal" className="h-px w-full shrink-0 bg-border" />
                <fieldset className="flex flex-col gap-4">
                  <legend className="mb-1.5 text-lg font-semibold">Gift recipient</legend>
                  <p className={DESC}>The person who will drive on the day.</p>
                  <div className="flex w-full flex-col gap-5">
                    <div className="flex w-full flex-col gap-2">
                      <label className={LABEL} htmlFor="recipient-name">
                        Full name
                      </label>
                      <input
                        id="recipient-name"
                        autoComplete="off"
                        maxLength={60}
                        className={INPUT}
                        value={recipient.name}
                        aria-invalid={(tried && !nameOk(recipient.name)) || undefined}
                        onChange={(e) => setRecipient({ ...recipient, name: e.target.value })}
                      />
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2 sm:items-start">
                      <div className="flex w-full flex-col gap-2">
                        <label className={LABEL} htmlFor="recipient-email">
                          Email address
                        </label>
                        <input
                          id="recipient-email"
                          type="email"
                          inputMode="email"
                          autoComplete="off"
                          maxLength={120}
                          className={INPUT}
                          value={recipient.email}
                          aria-invalid={(tried && !emailOk(recipient.email)) || undefined}
                          onChange={(e) => setRecipient({ ...recipient, email: e.target.value })}
                        />
                      </div>
                      <div className="flex w-full flex-col gap-2">
                        <label className={LABEL} htmlFor="recipient-mobile">
                          Phone number
                        </label>
                        <PhoneInput
                          id="recipient-mobile"
                          hint="recipient-mobile-hint"
                          value={recipient.phone}
                          invalid={tried && !phoneOk(recipient.phone)}
                          onChange={(v) => setRecipient({ ...recipient, phone: v })}
                        />
                        <p className={DESC} id="recipient-mobile-hint">
                          10-digit Indian mobile number.
                        </p>
                      </div>
                    </div>
                  </div>
                </fieldset>
                <fieldset className="flex flex-col gap-2" aria-describedby="recipient-notice-hint">
                  <legend className="mb-1.5 text-base font-semibold">Should we tell the recipient?</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className={RADIO_CARD}>
                      <input className="peer sr-only" type="radio" name="recipient-notice" value="notify" checked={notify} onChange={() => setNotify(true)} />
                      <span aria-hidden="true" className={RADIO_DOT} />
                      <Bell className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      Tell them about the gift
                    </label>
                    <label className={RADIO_CARD}>
                      <input className="peer sr-only" type="radio" name="recipient-notice" value="surprise" checked={!notify} onChange={() => setNotify(false)} />
                      <span aria-hidden="true" className={RADIO_DOT} />
                      <BellOff className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      Keep it a surprise
                    </label>
                  </div>
                  <p className={DESC} id="recipient-notice-hint" aria-live="polite">
                    {notify ? "We email the recipient about their gift once you pay." : "We will not contact the recipient. You tell them."}
                  </p>
                </fieldset>
              </>
            ) : null}
          </section>
        </div>

        {/* Review */}
        <aside aria-labelledby="review-heading" className="flex flex-col gap-6 rounded-xl border bg-card p-5 sm:p-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <h2 id="review-heading" className="text-xl font-semibold text-balance">
            Review your pre-registration
          </h2>
          <div className="flex items-center justify-between gap-4 rounded-lg bg-secondary px-4 py-3">
            <div className="flex flex-col">
              <p className="text-sm text-muted-foreground">Your city</p>
              <p className="font-semibold">
                {city.name} · {city.filled}/{entriesPerCity} entries filled
              </p>
            </div>
            <a className="shrink-0 text-sm font-medium underline underline-offset-4 hover:text-primary" href="/#register">
              Change city
            </a>
          </div>
          <div className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold tracking-wide uppercase">
              Your cars ({picked.length} of {CARS.length})
            </h3>
            {pickedCars.length ? (
              <ul className="flex flex-col gap-3">
                {pickedCars.map((car) => (
                  <li key={car.id} className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img alt="" loading="lazy" width={1344} height={756} className="aspect-[16/10] w-16 shrink-0 rounded-md object-cover" src={car.image} />
                    <div className="flex min-w-0 flex-col">
                      <p className="font-medium">{car.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {DRIVE.lapsPerCar} laps · {KM_PER_CAR} km
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No cars picked yet. Choose 1 to {CARS.length} to see your price.</p>
            )}
          </div>
          <div className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold tracking-wide uppercase">What is included</h3>
            <ul className="flex flex-col gap-2">
              <li className="flex items-start gap-3">
                <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                {picked.length
                  ? `${DRIVE.lapsPerCar} laps in ${picked.length === 1 ? "your car" : `each of your ${picked.length} cars`} (${picked.length * KM_PER_CAR} km)`
                  : `${DRIVE.lapsPerCar} laps in every car you pick`}
              </li>
              <li className="flex items-start gap-3">
                <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                Free photoshoot
              </li>
              <li className="flex items-start gap-3">
                <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                {picked.length
                  ? `${picked.length} COINRUSH game code${picked.length === 1 ? "" : "s"} (1 per car)`
                  : "1 COINRUSH game code for every car you pick"}
              </li>
            </ul>
          </div>
          <div className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold tracking-wide uppercase">{picked.length ? "Price breakup" : "Price for one car"}</h3>
            <dl className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-muted-foreground">
                  Speedfest drive{" "}
                  <span className="whitespace-nowrap">
                    ({carsLabel(Math.max(1, picked.length))} × {inrK(price.pricePerCar)})
                  </span>
                </dt>
                <dd className="font-medium whitespace-nowrap tabular-nums">{inr((picked.length ? q : one).listPrice)}</dd>
              </div>
              {price.discountPercent > 0 ? (
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted-foreground">
                    Early Bird Discount <span className="whitespace-nowrap">({price.discountPercent}%)</span>
                  </dt>
                  <dd className="font-medium whitespace-nowrap tabular-nums">− {inr((picked.length ? q : one).discount)}</dd>
                </div>
              ) : null}
            </dl>
            <div role="separator" aria-orientation="horizontal" className="h-px w-full shrink-0 bg-border" />
            <div className="flex items-baseline justify-between gap-4">
              <div className="flex flex-col">
                <p className="font-semibold">Total price</p>
                <p className="text-sm text-muted-foreground">Including {price.gstPercent}% GST</p>
              </div>
              <p className="text-xl font-semibold whitespace-nowrap tabular-nums">{inr((picked.length ? q : one).total)}</p>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold tracking-wide uppercase">When you pay</h3>
            <div className="flex items-center justify-between gap-4 rounded-lg bg-accent/20 px-4 py-3">
              <div className="flex flex-col">
                <p className="font-semibold">Payable today</p>
                <p className="text-sm text-muted-foreground">
                  Pre-registration · {picked.length > 1 ? `${picked.length} cars × ${inr(price.preRegPerCar)}` : `${inr(price.preRegPerCar)} per car`}
                </p>
              </div>
              <p className="font-display text-4xl leading-none font-extrabold whitespace-nowrap text-primary italic">
                {inr(picked.length ? q.preReg : one.preReg)}
              </p>
            </div>
            <div className="flex flex-col gap-2 rounded-lg border px-4 py-3">
              <div className="flex items-baseline justify-between gap-4">
                <p className="font-semibold text-pretty">
                  Payable when {city.name} fills its {entriesPerCity} entries
                </p>
                {picked.length ? <p className="text-xl font-semibold whitespace-nowrap tabular-nums">{inr(q.balance)}</p> : null}
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {picked.length ? "Nothing to pay on event day." : "Pick your cars to see the balance."}
              </p>
            </div>
            {!picked.length ? <p className="text-sm leading-relaxed text-muted-foreground">Nothing to pay on event day.</p> : null}
            <p className="text-sm leading-relaxed text-muted-foreground">Both payments include {price.gstPercent}% GST.</p>
          </div>
        </aside>

        <div className="lg:col-start-1 lg:row-start-2">
          <div className="flex flex-col gap-6">
            {error ? (
              <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 font-medium text-destructive">
                {error}
              </p>
            ) : null}
            <button type="submit" disabled={pending} className={btn("primary", "h-12 w-full px-6 text-base")}>
              {pending ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden="true" data-icon="inline-start" />
                  Taking you to payment…
                </>
              ) : (
                <>
                  Pay {inr(picked.length ? q.preReg : one.preReg)}
                  <ArrowRight aria-hidden="true" data-icon="inline-end" />
                </>
              )}
            </button>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <div className="flex flex-col gap-1">
                <p className="font-semibold">Turboride promise</p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  If {city.name} does not fill all {entriesPerCity} entries within {daysToFill} days, you get a full refund. If you prefer, you
                  can take an entry in another city of your choice instead.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  )
}
