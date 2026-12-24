"use client"

import { Check, Gift, Play, Ticket, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { btn } from "@/components/ui/btn"
import { BONUS_MINUTES, COMBO_NAME, PASSENGER, REEL_STYLES, REEL_VALUE, couponCode, plural, reelLabel, toggleChoice } from "@/lib/speedfest/bonuses"
import { CARS, inr } from "@/lib/speedfest/catalog"
import type { ComboPackage, Quote } from "@/lib/speedfest/pricing"
import { cn } from "@/lib/utils"
import { BonusCountdown } from "./bonus-timer"

export type BonusChoices = { coupon: boolean; reels: string[]; passengerCars: string[] }

const VALUE_TAG = "w-fit shrink-0 rounded-md bg-accent px-2 py-1 text-sm font-semibold whitespace-nowrap text-accent-foreground"
const CHOICE =
  "flex cursor-pointer items-center gap-3 rounded-lg border border-input bg-card px-3 py-2.5 font-medium hover:bg-muted/50 has-checked:border-primary has-checked:bg-primary/5 has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50"

function Box({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-[4px] border border-input",
        checked && "border-primary bg-primary text-primary-foreground",
      )}
    >
      {checked ? <Check className="size-3.5" /> : null}
    </span>
  )
}

function Heading({ n, title, tag, children }: { n: number; title: string; tag?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold tracking-wide text-primary uppercase">Bonus {n}</p>
        <h3 className="font-display text-2xl leading-none font-extrabold uppercase italic">{title}</h3>
        <p className="leading-relaxed text-muted-foreground">{children}</p>
      </div>
      {tag ? <p className={VALUE_TAG}>{tag}</p> : null}
    </div>
  )
}

/** YouTube's portrait cover, falling back to the standard ones. */
function ReelCover({ id, thumbnail }: { id: string; thumbnail?: string }) {
  const covers = [...(thumbnail ? [thumbnail] : []), ...["oardefault", "hq720", "hqdefault"].map((n) => `https://i.ytimg.com/vi/${id}/${n}.jpg`)]
  const [i, setI] = useState(0)
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt="" loading="lazy" src={covers[i]} onError={() => setI((x) => Math.min(x + 1, covers.length - 1))} className="absolute inset-0 size-full object-cover" />
  )
}

function ReelPlayer({ id, chosen, full, onToggle, onClose }: { id: string; chosen: boolean; full: boolean; onToggle: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={reelLabel(id) ?? "Reel sample"}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close()
      }}
      className="m-auto w-[min(92vw,22rem)] rounded-xl border bg-card p-0 text-foreground backdrop:bg-black/70"
    >
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-4">
          <p className="font-semibold">{reelLabel(id)}</p>
          <button type="button" aria-label="Close" onClick={() => ref.current?.close()} className={btn("ghost", "size-10")}>
            <X aria-hidden="true" />
          </button>
        </div>
        <iframe
          title={reelLabel(id) ?? "Reel sample"}
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="mx-auto aspect-[9/16] max-h-[65vh] w-auto max-w-full rounded-lg bg-black"
        />
        <button
          type="button"
          disabled={!chosen && full}
          onClick={() => {
            onToggle()
            ref.current?.close()
          }}
          className={btn(chosen ? "outline" : "primary", "h-11 w-full px-4")}
        >
          {chosen ? "Remove this reel" : "Choose this reel"}
        </button>
      </div>
    </dialog>
  )
}

/** The three timed bonuses for all 5 cars. */
export function Bonuses({ endsAt, pkg, quote: q, discountPercent, comboPercent, value, onChange }: {
  endsAt: number
  pkg: ComboPackage
  quote: Quote
  discountPercent: number
  comboPercent: number
  value: BonusChoices
  onChange: (v: BonusChoices) => void
}) {
  const [playing, setPlaying] = useState<string | null>(null)
  const hasCoupon = comboPercent > 0
  const first = hasCoupon ? 2 : 1
  const reelsFull = value.reels.length >= pkg.reels
  const carsFull = value.passengerCars.length >= PASSENGER.maxCars
  const toggleReel = (id: string) => onChange({ ...value, reels: toggleChoice(value.reels, id, pkg.reels) })
  const code = couponCode(comboPercent)

  return (
    <section aria-labelledby="bonus-heading" className="overflow-hidden rounded-xl border border-primary bg-card">
      <div className="flex flex-col gap-4 bg-band-primary p-4 sm:p-5">
        <div className="flex flex-col gap-1">
          <p className="flex items-center gap-2 text-sm font-semibold tracking-wide text-primary uppercase">
            <Gift className="size-4 shrink-0" aria-hidden="true" />
            {hasCoupon ? 3 : 2} bonuses unlocked
          </p>
          <h3 id="bonus-heading" className="max-w-lg text-xl font-semibold text-balance">
            Claim your bonuses in {BONUS_MINUTES} minutes. Offer expires when timer hits zero or if page is closed
          </h3>
        </div>
        <BonusCountdown endsAt={endsAt} />
      </div>

      <div className="flex flex-col gap-6 p-4 sm:p-5">
        {hasCoupon ? (
          <div className="flex flex-col gap-4 border-b pb-6">
            <Heading n={1} title={COMBO_NAME} tag={`Extra ${comboPercent}% off`}>
              EXTRA {comboPercent}% OFF
            </Heading>
            <p className="font-semibold">{value.coupon ? "Coupon applied. Price updated." : "Click the button to apply your coupon"}</p>
            <div
              className={cn(
                "flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-lg border-2 border-dashed p-4",
                value.coupon ? "border-success bg-band-success" : "border-primary bg-band-accent",
              )}
            >
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">
                  {value.coupon
                    ? `Your price with the ${COMBO_NAME}`
                    : discountPercent > 0
                      ? `Your price after the ${discountPercent}% Early Bird Discount`
                      : "Your price"}
                </p>
                <p className="flex flex-wrap items-baseline gap-x-3">
                  <span className="font-display text-4xl leading-none font-extrabold whitespace-nowrap tabular-nums italic">{inr(q.total)}</span>
                  {value.coupon ? <s className="text-muted-foreground tabular-nums">{inr(q.earlyBirdPrice)}</s> : null}
                </p>
              </div>
              {value.coupon ? (
                <button type="button" onClick={() => onChange({ ...value, coupon: false })} className={btn("outline", "h-11 px-4")}>
                  Remove
                </button>
              ) : (
                <div className="flex flex-col items-center gap-1">
                  <button type="button" onClick={() => onChange({ ...value, coupon: true })} className={btn("primary", "h-11 px-4 text-base")}>
                    <Ticket aria-hidden="true" data-icon="inline-start" />
                    {code} ({comboPercent}% OFF)
                  </button>
                  <span aria-hidden="true" className="text-sm text-muted-foreground">
                    Click to Apply
                  </span>
                </div>
              )}
            </div>
            <p role="status" className={cn("font-semibold text-success", !value.coupon && "sr-only")}>
              {value.coupon ? `Coupon ${code} applied — extra ${inr(q.comboDiscount)} off, ${inr(q.discount + q.comboDiscount)} total discount!` : ""}
            </p>
          </div>
        ) : null}

        <div className="flex flex-col gap-4 border-b pb-6">
          <Heading n={first} title="Instagram Reel">
            30–45 second HD reel of your drive.
          </Heading>
          <p className="font-semibold">
            You get {plural(pkg.reels, "reel")} of your choice.
          </p>
          <p id="reel-count" aria-live="polite" className="text-muted-foreground">
            Choose your reel style.{" "}
            <span className="font-semibold text-foreground">
              {value.reels.length} of {pkg.reels} chosen
            </span>
            {reelsFull ? ". Deselect to choose another." : ""}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {REEL_STYLES.map((style) => (
              <div key={style.id} role="group" aria-label={style.name} className="flex flex-col gap-3 rounded-lg border p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{style.name}</p>
                    <p className="text-sm text-muted-foreground">{style.length}</p>
                  </div>
                  <p className={VALUE_TAG}>{inr(REEL_VALUE)} value</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {style.samples.map((s) => {
                    const chosen = value.reels.includes(s.id)
                    return (
                      <div key={s.id} className="flex flex-col gap-2">
                        <button
                          type="button"
                          aria-label={`Play ${reelLabel(s.id)}`}
                          onClick={() => setPlaying(s.id)}
                          className={cn(
                            "group relative aspect-[9/16] overflow-hidden rounded-lg bg-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                            chosen && "ring-2 ring-primary",
                          )}
                        >
                          <ReelCover id={s.id} thumbnail={s.thumbnail} />
                          <span className="absolute top-1/2 left-1/2 flex size-12 -translate-1/2 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:scale-110 motion-reduce:transition-none">
                            <Play className="size-5 fill-current" aria-hidden="true" />
                          </span>
                        </button>
                        <label className={cn(CHOICE, "justify-center gap-2 px-2")}>
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={chosen}
                            disabled={!chosen && reelsFull}
                            aria-label={`Choose ${reelLabel(s.id)}`}
                            aria-describedby="reel-count"
                            onChange={() => toggleReel(s.id)}
                          />
                          <Box checked={chosen} />
                          {chosen ? "Chosen" : "Choose"}
                        </label>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <Heading n={first + 1} title="Co-passenger laps" tag={`${inr(PASSENGER.valuePerLap)} value per lap`}>
            Take a friend, partner or kid ({PASSENGER.minAge}+ years) with you, as a co-passenger
          </Heading>
          <p className="font-semibold">
            Choose up to {PASSENGER.maxCars} cars. {plural(pkg.pilotLaps, "lap")} with the pilot; {plural(pkg.passengerLaps, "lap")} with your passenger.
          </p>
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-3 text-muted-foreground">
              Passenger cars ·{" "}
              <span className="font-semibold text-foreground">
                {value.passengerCars.length} of {PASSENGER.maxCars} chosen
              </span>
              {carsFull ? ". Deselect to choose another." : ""}
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {CARS.map((car) => {
                const chosen = value.passengerCars.includes(car.id)
                return (
                  <label key={car.id} className={CHOICE}>
                    <input
                      type="checkbox"
                      className="sr-only"
                      name={`passenger-${car.id}`}
                      checked={chosen}
                      disabled={!chosen && carsFull}
                      onChange={() => onChange({ ...value, passengerCars: toggleChoice(value.passengerCars, car.id, PASSENGER.maxCars) })}
                    />
                    <Box checked={chosen} />
                    {car.name}
                  </label>
                )
              })}
            </div>
          </fieldset>
        </div>
      </div>

      {playing ? (
        <ReelPlayer
          id={playing}
          chosen={value.reels.includes(playing)}
          full={reelsFull}
          onToggle={() => toggleReel(playing)}
          onClose={() => setPlaying(null)}
        />
      ) : null}
    </section>
  )
}
