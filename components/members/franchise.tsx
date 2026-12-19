"use client"

import { ArrowRight, ChevronDown, ChevronUp, CircleAlert, CircleCheck, Loader2 } from "lucide-react"
import { useId, useRef, useState, useTransition } from "react"
import { applyFranchiseAction } from "@/app/members/actions"
import { FaqAccordion } from "@/components/landing/faq-accordion"
import { btn, INPUT, LABEL } from "@/components/ui/btn"
import { CONTACT, inr } from "@/lib/speedfest/catalog"
import {
  FRANCHISE,
  FRANCHISE_FAQ,
  FUNDING,
  QUESTIONS,
  SITE,
  SITE_TENURE,
  STATUS_LABEL,
  TIMELINE,
  answers,
  type FranchiseApplication,
  type Option,
} from "@/lib/speedfest/franchise-catalog"
import type { FieldErrors, FranchiseInput } from "@/lib/speedfest/franchise"
import { cn } from "@/lib/utils"

const CARD = "flex flex-col gap-5 rounded-xl border bg-card p-5 sm:p-6"
const H3 = "text-lg font-semibold"
const dateFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" })

const STEPS = [
  { title: `Pay the EOI fee of ${inr(FRANCHISE.eoiFee)}`, detail: "EOI means expression of interest. Your application is then considered." },
  { title: "We review your application", detail: "Not every application is chosen." },
  { title: `If chosen, pay the balance of ${inr(FRANCHISE.balance)}`, detail: "You become the official franchise." },
  {
    title: "Turboride runs the event",
    detail: "We visit your city, do the marketing in local media and on social media, and conduct the Speedfest event.",
  },
  {
    title: `You earn ${FRANCHISE.commissionPercent}% on each sale`,
    detail: `${inr(FRANCHISE.commissionPerSale)} out of ${inr(FRANCHISE.salePrice)} per car. Turboride keeps the rest.`,
  },
]

const NEXT_STEPS = [
  { title: "We review your application", detail: "Not every application is chosen." },
  { title: `If you are chosen, you pay the balance of ${inr(FRANCHISE.balance)}`, detail: "You then become the official franchise." },
]

type City = { id: string; name: string }

export function FranchiseSection({
  application,
  defaults,
  cities,
  payState,
}: {
  application: FranchiseApplication | null
  defaults: { name: string; email: string; phone: string; city: string }
  cities: City[]
  payState: string
}) {
  const [open, setOpen] = useState(Boolean(application) || Boolean(payState))
  const panelId = useId()
  return (
    <section id="franchise" aria-labelledby="franchise-heading" className="scroll-mt-16 border-t bg-band-primary">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-12 sm:px-6 md:py-16">
        <div className="flex max-w-2xl flex-col gap-3">
          <p className="text-sm font-semibold tracking-widest text-foreground uppercase">Franchise</p>
          <h2 id="franchise-heading" className="font-display text-4xl leading-none font-extrabold text-balance uppercase italic sm:text-5xl">
            Own a Speedfest franchise
          </h2>
          <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
            You invest, Turboride runs the event, and you earn {FRANCHISE.commissionPercent}% on each sale.
          </p>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen(!open)}
            className={btn("primary", "mt-3 h-12 w-fit px-6 text-base")}
          >
            {open ? "Hide details" : "Click for details"}
            {open ? <ChevronUp aria-hidden="true" data-icon="inline-end" /> : <ChevronDown aria-hidden="true" data-icon="inline-end" />}
          </button>
        </div>

        <div id={panelId} hidden={!open} className="flex flex-col gap-6">
          <PayNotice state={payState} hasApplication={Boolean(application)} />
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Franchise cost" value={inr(FRANCHISE.fee)} detail="The proposed cost of one franchise." />
            <Stat label="EOI fee" value={inr(FRANCHISE.eoiFee)} detail="Expression of interest fee. You pay this first." />
            <Stat
              label="Your commission"
              value={`${FRANCHISE.commissionPercent}%`}
              detail={`${inr(FRANCHISE.commissionPerSale)} out of ${inr(FRANCHISE.salePrice)} per car.`}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
            <div className={CARD}>
              <div className="flex flex-col gap-1">
                <h3 className={H3}>How it works</h3>
                <p className="text-sm text-muted-foreground">FICO means franchise invested, company operated.</p>
              </div>
              <ol className="flex flex-col gap-4">
                {STEPS.map((s, i) => (
                  <li key={s.title} className="flex items-start gap-3">
                    <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">
                      {i + 1}
                    </span>
                    <div className="flex flex-col gap-1">
                      <p className="font-medium">{s.title}</p>
                      <p className="text-sm leading-relaxed text-muted-foreground">{s.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <EarningsCalculator />
          </div>

          {application ? (
            <ApplicationStatus application={application} cities={cities} />
          ) : (
            <ApplyForm defaults={defaults} cities={cities} />
          )}

          <div className="grid gap-6 lg:grid-cols-[2fr_1fr] lg:items-start">
            <div className={CARD}>
              <h3 className={H3}>Franchise questions</h3>
              <FaqAccordion items={FRANCHISE_FAQ} bare />
            </div>
            <div className={CARD}>
              <div className="flex flex-col gap-1">
                <h3 className={H3}>Interested? Contact us</h3>
                <p className="leading-relaxed text-muted-foreground">If you have questions, WhatsApp us directly.</p>
              </div>
              <a
                href={`https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent("Hi Turboride, I have a question about the Speedfest franchise.")}`}
                target="_blank"
                rel="noopener noreferrer"
                className={btn("outline", "h-12 px-6 text-base")}
              >
                <img alt="" width={20} height={20} className="size-5" src="/speedfest/logos/whatsapp.svg" />
                WhatsApp us
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function PayNotice({ state, hasApplication }: { state: string; hasApplication: boolean }) {
  if (!state) return null
  if (state === "paid" && hasApplication) {
    return (
      <p role="status" className="flex max-w-2xl items-start gap-3 rounded-lg border bg-card px-4 py-3 leading-relaxed font-medium">
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
        EOI fee received. Your application is in, and we have emailed you the details.
      </p>
    )
  }
  return (
    <p role="status" className="flex max-w-2xl items-start gap-3 rounded-lg border bg-card px-4 py-3 leading-relaxed font-medium">
      <CircleAlert className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
      {state === "failed"
        ? "The EOI payment did not go through, and nothing was charged. You can try again below."
        : "We are still confirming your EOI payment with the bank. This page shows your application as soon as it is confirmed, usually within a few minutes."}
    </p>
  )
}

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border bg-card p-5">
      <p className="text-sm font-semibold tracking-wide uppercase">{label}</p>
      <p className="font-display text-4xl leading-none font-extrabold italic">{value}</p>
      <p className="text-sm text-muted-foreground">{detail}</p>
    </div>
  )
}

function EarningsCalculator() {
  const [people, setPeople] = useState(40)
  const sales = people * FRANCHISE.salePrice
  const mine = Math.round((sales * FRANCHISE.commissionPercent) / 100)
  const rangeId = useId()
  return (
    <div className={CARD}>
      <div className="flex flex-col gap-1">
        <h3 className={H3}>What a franchise can earn</h3>
        <p className="text-sm text-muted-foreground">Move the slider to see what you earn from one event.</p>
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <label htmlFor={rangeId} className="font-medium">
            Participants at your event
          </label>
          <output htmlFor={rangeId} className="font-display text-4xl leading-none font-extrabold italic">
            {people}
          </output>
        </div>
        <input
          id={rangeId}
          type="range"
          min={10}
          max={FRANCHISE.maxPeoplePerDay}
          step={1}
          value={people}
          onChange={(e) => setPeople(Number(e.target.value))}
          className="w-full accent-[var(--primary)]"
        />
        <div className="grid grid-cols-4 gap-2">
          {[20, 40, 60, FRANCHISE.maxPeoplePerDay].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={people === n}
              onClick={() => setPeople(n)}
              className={cn(btn(people === n ? "primary" : "outline", "h-11 text-base"))}
            >
              {n}
              {n === FRANCHISE.maxPeoplePerDay ? <span className="text-xs font-normal">max</span> : null}
              <span className="sr-only"> participants</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-1 rounded-lg bg-primary p-4 text-primary-foreground" aria-live="polite">
        <p className="text-sm font-semibold uppercase">You earn</p>
        <p className="font-display text-5xl leading-none font-extrabold italic">{inr(mine)}</p>
        <p className="text-sm font-semibold uppercase">per event</p>
      </div>
      <dl className="flex flex-col rounded-lg border">
        <Row label={`${people} participants × ${inr(FRANCHISE.salePrice)} per person`} value={inr(sales)} />
        <Row label={`Your ${FRANCHISE.commissionPercent}% commission`} value={inr(mine)} strong />
        <Row label={`Turboride keeps ${FRANCHISE.companyPercent}%`} value={inr(sales - mine)} />
      </dl>
      <p className="text-sm leading-relaxed text-muted-foreground">
        An estimate, not a guaranteed amount. The maximum is {FRANCHISE.maxPeoplePerDay} people a day, which is {inr(FRANCHISE.maxEarning)} per
        event.
      </p>
    </div>
  )
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 not-last:border-b">
      <dt className={strong ? "font-medium" : "text-muted-foreground"}>{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  )
}

function ApplicationStatus({ application: a, cities }: { application: FranchiseApplication; cities: City[] }) {
  const cityName = cities.find((c) => c.id === a.cityId)?.name ?? a.cityId
  const rows = [{ label: "Reference", value: a.id }, { label: "Applied on", value: dateFmt.format(new Date(a.appliedOn)) }, ...answers(a)]
  return (
    <section aria-labelledby="franchise-application-heading" className={CARD}>
      <div className="flex flex-col gap-2">
        <h3 id="franchise-application-heading" className={cn(H3, "flex flex-wrap items-center gap-2")}>
          Application received
          <span className="inline-flex h-6 items-center rounded-full bg-secondary px-2.5 text-sm font-medium text-secondary-foreground">
            EOI fee paid: {inr(a.eoiAmount)}
          </span>
          <span
            className={cn(
              "inline-flex h-6 items-center rounded-full px-2.5 text-sm font-medium",
              a.status === "approved" ? "bg-accent text-accent-foreground" : a.status === "rejected" ? "border bg-background text-muted-foreground" : "bg-muted",
            )}
          >
            {STATUS_LABEL[a.status]}
          </span>
        </h3>
        <p className="leading-relaxed break-words text-muted-foreground">
          Thanks, {a.name}. We have your application for a franchise in {cityName}. We will contact you on +91 {a.phone} or {a.email}.
        </p>
        {a.status === "approved" ? (
          <p className="leading-relaxed font-medium">
            Your application is approved. We will contact you about the balance of {inr(FRANCHISE.balance)}.
          </p>
        ) : a.status === "rejected" ? (
          <p className="leading-relaxed font-medium">We are not able to go ahead with your application this time. Your EOI fee of {inr(a.eoiAmount)} is refunded.</p>
        ) : null}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <dl className="flex flex-col gap-3">
          {rows.map((r) => (
            <div key={r.label} className="flex flex-col gap-0.5">
              <dt className="text-sm text-muted-foreground">{r.label}</dt>
              <dd className="font-medium break-words whitespace-pre-line">{r.value}</dd>
            </div>
          ))}
        </dl>
        {a.status === "pending" ? (
          <div className="flex flex-col gap-3">
            <h4 className="text-sm font-semibold tracking-wide uppercase">What happens next</h4>
            <ol className="flex flex-col gap-4">
              {NEXT_STEPS.map((s, i) => (
                <li key={s.title} className="flex items-start gap-3">
                  <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">
                    {i + 1}
                  </span>
                  <div className="flex flex-col gap-1">
                    <p className="font-medium">{s.title}</p>
                    <p className="text-sm text-muted-foreground">{s.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </div>
    </section>
  )
}

const EMPTY = { area: "", background: "", funding: "", timeline: "", site: "", siteTenure: "", willHelp: false }

function ApplyForm({ defaults, cities }: { defaults: { name: string; email: string; phone: string; city: string }; cities: City[] }) {
  const [v, setV] = useState<FranchiseInput>({ ...defaults, ...EMPTY })
  const [errors, setErrors] = useState<FieldErrors>({})
  const [error, setError] = useState("")
  const [pending, start] = useTransition()
  const formRef = useRef<HTMLFormElement>(null)
  const set = <K extends keyof FranchiseInput>(k: K, val: FranchiseInput[K]) => {
    setV((x) => ({ ...x, [k]: val }))
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }))
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    start(async () => {
      const r = await applyFranchiseAction(v).catch(() => ({ ok: false as const, error: "Something went wrong. Please try again." }))
      if (r.ok) {
        window.location.assign(r.redirectUrl)
        return
      }
      const fields = "fields" in r && r.fields ? r.fields : {}
      setErrors(fields)
      setError(r.error)
      const first = Object.keys(fields)[0]
      if (first) formRef.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus()
    })
  }

  return (
    <div className={cn(CARD, "gap-6")}>
      <div className="flex flex-col gap-1">
        <h3 className={H3}>Apply for a franchise</h3>
        <p className="text-sm text-muted-foreground">
          Answer a few questions and pay the EOI fee of {inr(FRANCHISE.eoiFee)}. We then consider your application.
        </p>
      </div>
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:items-start">
        <form id="franchise-form" ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-6">
          <Group title="Basics and contact">
            <Field id="fr-name" label="Full name" error={errors.name}>
              <input id="fr-name" data-field="name" autoComplete="name" maxLength={80} value={v.name} onChange={(e) => set("name", e.target.value)} className={INPUT} aria-invalid={!!errors.name} aria-describedby={errors.name ? "fr-name-error" : undefined} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="fr-email" label="Email address" error={errors.email}>
                <input id="fr-email" data-field="email" type="email" inputMode="email" autoComplete="email" maxLength={120} value={v.email} onChange={(e) => set("email", e.target.value)} className={INPUT} aria-invalid={!!errors.email} aria-describedby={errors.email ? "fr-email-error" : undefined} />
              </Field>
              <Field id="fr-phone" label="Phone number" error={errors.phone} hint="10-digit Indian mobile number.">
                <div className="flex gap-2">
                  <span className="flex h-11 items-center rounded-lg border bg-muted px-3 text-sm">+91</span>
                  <input id="fr-phone" data-field="phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={14} value={v.phone} onChange={(e) => set("phone", e.target.value)} className={INPUT} aria-invalid={!!errors.phone} aria-describedby={errors.phone ? "fr-phone-error" : "fr-phone-hint"} />
                </div>
              </Field>
              <Field id="fr-city" label="City you want a franchise in" error={errors.city}>
                <select id="fr-city" data-field="city" value={v.city} onChange={(e) => set("city", e.target.value)} className={cn(INPUT, "bg-background")} aria-invalid={!!errors.city}>
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="fr-area" label="Neighborhood or area" error={errors.area}>
                <input id="fr-area" data-field="area" maxLength={80} value={v.area} onChange={(e) => set("area", e.target.value)} className={INPUT} aria-invalid={!!errors.area} aria-describedby={errors.area ? "fr-area-error" : undefined} />
              </Field>
            </div>
          </Group>

          <Group title="Background">
            <Field id="fr-bg" label="Your current business or work experience" error={errors.background} hint="A brief summary is enough.">
              <textarea id="fr-bg" data-field="background" rows={4} maxLength={1000} value={v.background} onChange={(e) => set("background", e.target.value)} className={cn(INPUT, "h-auto py-2")} aria-invalid={!!errors.background} aria-describedby={errors.background ? "fr-bg-error" : "fr-bg-hint"} />
            </Field>
          </Group>

          <Group title="Readiness and capital">
            <Choice name="funding" legend={QUESTIONS.funding} hint={`${inr(FRANCHISE.eoiFee)} EOI fee now, and the balance of ${inr(FRANCHISE.balance)} if you are chosen.`} options={FUNDING} value={v.funding} onChange={(x) => set("funding", x)} error={errors.funding} />
            <Choice name="timeline" legend={QUESTIONS.timeline} options={TIMELINE} value={v.timeline} onChange={(x) => set("timeline", x)} error={errors.timeline} />
          </Group>

          <Group title="Location and space">
            <p className="leading-relaxed text-muted-foreground">
              You are local and know your city best. As the franchise, you take an active part in finding a suitable site for the event, and you
              help us get the local permissions and support the event needs.
            </p>
            <Choice name="site" legend={QUESTIONS.site} options={SITE} value={v.site} onChange={(x) => set("site", x)} error={errors.site} />
            {v.site === "yes" ? (
              <Choice name="siteTenure" legend={QUESTIONS.siteTenure} options={SITE_TENURE} value={v.siteTenure} onChange={(x) => set("siteTenure", x)} error={errors.siteTenure} />
            ) : null}
            <div className="flex flex-col gap-2">
              <label className={cn("flex items-start gap-3 rounded-lg border bg-background p-4 text-base", errors.willHelp && "border-destructive")}>
                <input
                  type="checkbox"
                  data-field="willHelp"
                  checked={v.willHelp}
                  onChange={(e) => set("willHelp", e.target.checked)}
                  className="mt-1 size-4 shrink-0 accent-[var(--primary)]"
                  aria-invalid={!!errors.willHelp}
                  aria-describedby={errors.willHelp ? "fr-help-error" : undefined}
                />
                {QUESTIONS.siteHelp}
              </label>
              {errors.willHelp ? (
                <p id="fr-help-error" className="text-sm font-medium text-destructive">
                  {errors.willHelp}
                </p>
              ) : null}
            </div>
          </Group>
        </form>

        <aside className="flex flex-col gap-4 rounded-xl bg-muted p-5 lg:sticky lg:top-20">
          <div className="flex items-center justify-between gap-3">
            <p className="font-medium">EOI fee</p>
            <p className="font-display text-4xl leading-none font-extrabold italic">{inr(FRANCHISE.eoiFee)}</p>
          </div>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm leading-relaxed">
            <li>EOI means expression of interest. You pay it to apply.</li>
            <li>It does not guarantee a franchise.</li>
            <li>If you are chosen, you pay the balance of {inr(FRANCHISE.balance)}.</li>
          </ul>
          {error ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          ) : null}
          <button type="submit" form="franchise-form" disabled={pending} className={btn("primary", "h-12 px-6 text-base")}>
            {pending ? <Loader2 className="animate-spin" aria-hidden="true" data-icon="inline-start" /> : null}
            {pending ? "Starting payment…" : `Pay ${inr(FRANCHISE.eoiFee)} and apply`}
            {pending ? null : <ArrowRight aria-hidden="true" data-icon="inline-end" />}
          </button>
        </aside>
      </div>
    </div>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const id = useId()
  return (
    <fieldset aria-labelledby={id} className="flex flex-col gap-5 not-first:border-t not-first:pt-6">
      <legend id={id} className="contents">
        <span className="text-base font-semibold">{title}</span>
      </legend>
      {children}
    </fieldset>
  )
}

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

function Choice({
  name,
  legend,
  hint,
  options,
  value,
  onChange,
  error,
}: {
  name: keyof FranchiseInput
  legend: string
  hint?: string
  options: Option[]
  value: string
  onChange: (v: string) => void
  error?: string
}) {
  const id = useId()
  return (
    <div role="radiogroup" aria-labelledby={`${id}-l`} aria-describedby={error ? `${id}-e` : hint ? `${id}-h` : undefined} className="flex flex-col gap-2">
      <p id={`${id}-l`} className={LABEL}>
        {legend}
      </p>
      {hint ? (
        <p id={`${id}-h`} className="-mt-1 text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {options.map((o, i) => (
          <label
            key={o.value}
            className={cn(
              "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border bg-background px-4 py-2 text-base has-checked:border-primary has-checked:bg-band-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
              error && "border-destructive",
            )}
          >
            <input
              type="radio"
              name={`fr-${name}`}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              data-field={i === 0 ? name : undefined}
              className="size-4 accent-[var(--primary)]"
            />
            {o.label}
          </label>
        ))}
      </div>
      {error ? (
        <p id={`${id}-e`} className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
