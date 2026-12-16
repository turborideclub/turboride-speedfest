"use client"

import { useState } from "react"
import { carsLabel, inr, inrK } from "@/lib/speedfest/catalog"
import { quote, type PriceConfig } from "@/lib/speedfest/pricing"

/** "Your price" box: pick 1 to 5 cars and see today's payment, the balance and the total. */
export function PriceCalculator({ cfg, maxCars, entriesPerCity }: { cfg: PriceConfig; maxCars: number; entriesPerCity: number }) {
  const [count, setCount] = useState(1)
  const q = quote(count, cfg)
  return (
    <div className="flex flex-col gap-5 rounded-xl border bg-card p-6">
      <h3 className="text-xl font-semibold">Your price</h3>
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1.5 text-sm font-medium">How many cars will you drive?</legend>
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: maxCars }, (_, i) => i + 1).map((n) => (
            <label
              key={n}
              className="flex h-11 cursor-pointer items-center justify-center rounded-lg border border-input text-lg font-semibold tabular-nums hover:bg-secondary has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            >
              <input
                type="radio"
                className="sr-only"
                name="price-car-count"
                value={n}
                checked={count === n}
                onChange={() => setCount(n)}
              />
              {n}
              <span className="sr-only">{n === 1 ? "car" : "cars"}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div aria-live="polite" className="flex flex-col gap-4">
        <dl className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-muted-foreground">
              Speedfest drive{" "}
              <span className="whitespace-nowrap">
                ({carsLabel(count)} × {inrK(cfg.pricePerCar)})
              </span>
            </dt>
            <dd className="font-medium whitespace-nowrap tabular-nums">{inr(q.listPrice)}</dd>
          </div>
          {q.discount > 0 ? (
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted-foreground">
                Early Bird Discount <span className="whitespace-nowrap">({cfg.discountPercent}%)</span>
              </dt>
              <dd className="font-medium whitespace-nowrap tabular-nums">− {inr(q.discount)}</dd>
            </div>
          ) : null}
        </dl>
        <div role="separator" aria-orientation="horizontal" className="h-px w-full shrink-0 bg-border" />
        <div className="flex items-baseline justify-between gap-4">
          <div className="flex flex-col">
            <p className="font-semibold">Total you pay</p>
            <p className="text-sm text-muted-foreground">Including GST</p>
          </div>
          <p className="font-display text-4xl leading-none font-extrabold whitespace-nowrap text-primary italic">{inr(q.total)}</p>
        </div>
        <dl className="flex flex-col gap-3 rounded-lg bg-secondary p-4">
          <div className="flex items-baseline justify-between gap-4">
            <dt>Today, to pre-register</dt>
            <dd className="font-medium whitespace-nowrap tabular-nums">{inr(q.preReg)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt>When your city fills its {entriesPerCity} entries</dt>
            <dd className="font-medium whitespace-nowrap tabular-nums">{inr(q.balance)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt>On event day</dt>
            <dd className="font-medium whitespace-nowrap tabular-nums">₹0</dd>
          </div>
        </dl>
      </div>
    </div>
  )
}
