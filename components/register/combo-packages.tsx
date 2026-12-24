"use client"

import { BadgePercent } from "lucide-react"
import { COMBO_NAME } from "@/lib/speedfest/bonuses"
import { CARS, DRIVE, inr } from "@/lib/speedfest/catalog"
import { COMBO_PACKAGES, quote, type PriceConfig } from "@/lib/speedfest/pricing"

/** The two packages for all 5 cars: laps per car, with the price for each. */
export function ComboPackages({ price, laps, onLaps, couponApplied, offerOpen }: {
  price: PriceConfig
  laps: number
  onLaps: (laps: number) => void
  couponApplied: boolean
  offerOpen: boolean
}) {
  const earlyBird = price.discountPercent > 0 ? `${price.discountPercent}% Early Bird Discount` : null
  const title = couponApplied
    ? "Coupon applied."
    : !offerOpen && earlyBird
      ? `All ${CARS.length} cars picked, with your ${earlyBird}.`
      : `All ${CARS.length} cars picked.`
  return (
    <div className="rounded-xl border border-accent bg-band-accent p-4 sm:p-5">
      <fieldset aria-describedby="combo-hint" className="flex flex-col gap-4">
        <legend className="mb-1">
          <span className="flex items-center gap-2 text-sm font-semibold tracking-wide text-primary uppercase">
            <BadgePercent className="size-4 shrink-0" aria-hidden="true" />
            {couponApplied ? `${COMBO_NAME} applied` : "Combo packages unlocked"}
          </span>
          <span className="mt-1 block text-xl font-semibold text-balance">{title}</span>
        </legend>
        <p id="combo-hint" className="leading-relaxed text-muted-foreground">
          Choose laps per car.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {COMBO_PACKAGES.map((p) => {
            const q = quote(CARS.length, price, { laps: p.laps, combo: couponApplied })
            return (
              <label
                key={p.laps}
                className="relative flex cursor-pointer flex-col gap-3 rounded-lg border border-input bg-card p-4 has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
              >
                <span className="absolute -top-2.5 left-4 rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium tracking-wide text-primary-foreground uppercase">
                  {p.label}
                </span>
                <span className="flex items-center justify-between gap-4 sm:flex-col sm:items-start sm:justify-start">
                  <span className="flex items-start gap-3">
                    <input type="radio" name="combo-laps" value={p.laps} checked={laps === p.laps} onChange={() => onLaps(p.laps)} className="peer sr-only" />
                    <span aria-hidden="true" className="mt-1 size-4 shrink-0 rounded-full border border-input bg-card peer-checked:border-5 peer-checked:border-primary" />
                    <span className="flex flex-col">
                      <span className="font-semibold">
                        {p.laps} laps in all {CARS.length} cars
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {p.laps * CARS.length} laps · {p.laps * CARS.length * DRIVE.lapKm} km
                      </span>
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-1 text-right sm:items-start sm:text-left">
                    {q.discount > 0 || couponApplied ? (
                      <s className="text-sm text-muted-foreground tabular-nums">
                        <span className="sr-only">Original price </span>
                        {inr(q.listPrice)}
                      </s>
                    ) : null}
                    {couponApplied && earlyBird ? (
                      <span className="text-sm text-muted-foreground">
                        <s className="tabular-nums">{inr(q.earlyBirdPrice)}</s> after {earlyBird}
                      </span>
                    ) : null}
                    <span className="font-display text-3xl leading-none font-extrabold whitespace-nowrap text-primary tabular-nums italic">
                      <span className="sr-only">Your price </span>
                      {inr(q.total)}
                    </span>
                    {couponApplied ? (
                      <span className="text-sm font-semibold text-success">({COMBO_NAME} applied)</span>
                    ) : q.discount > 0 ? (
                      <span className="text-sm font-medium">Save {inr(q.discount)}.</span>
                    ) : null}
                  </span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>
    </div>
  )
}
