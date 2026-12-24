import { ArrowRight, Check } from "lucide-react"
import { btn } from "@/components/ui/btn"
import { inr } from "@/lib/speedfest/catalog"
import type { RaceRow } from "./cities"

/** Landing-page sign-up start: pick a city, then continue to /register for cars and details. */
export function RegisterTeaser({ rows, entriesPerCity, preRegPerCar, discountPercent, secondPercent, paused }: {
  rows: (RaceRow & { open: boolean })[]
  entriesPerCity: number
  preRegPerCar: number
  discountPercent: number
  secondPercent: number
  paused: boolean
}) {
  return (
    <section id="register" className="scroll-mt-16">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-2 lg:gap-16">
        <div className="flex flex-col gap-8">
          <div className="flex max-w-2xl flex-col gap-3">
            <p className="text-sm font-semibold tracking-widest text-primary uppercase">Pre-register</p>
            <h2 className="font-display text-4xl leading-none font-extrabold text-balance break-words uppercase italic sm:text-5xl">
              Hold your spot for {inr(preRegPerCar)} per car
            </h2>
            <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
              Pick 1 to 5 cars. Pay {inr(preRegPerCar)} per car today, {secondPercent}% of {discountPercent > 0 ? "the discounted price" : "the price"} when your city fills, and the balance on event day.
            </p>
          </div>
          <ul className="flex flex-col gap-3">
            {discountPercent > 0 ? (
              <li className="flex items-start gap-3 text-lg">
                <Check className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
                {discountPercent}% Early Bird Discount on every car you pick
              </li>
            ) : null}
            <li className="flex items-start gap-3 text-lg">
              <Check className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
              Free photoshoot
            </li>
            <li className="flex items-start gap-3 text-lg">
              <Check className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />1 COINRUSH game code for every car you pick
            </li>
          </ul>
        </div>
        <div className="rounded-xl border bg-card p-5 sm:p-8">
          {paused ? (
            <p className="text-lg leading-relaxed">
              Pre-registration is paused right now. Please check back soon, or message us on WhatsApp.
            </p>
          ) : (
            <form action="/register" method="get">
              <div className="flex w-full flex-col gap-5">
                <fieldset className="flex flex-col gap-4">
                  <legend className="mb-1.5 text-sm font-medium">Choose your city</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {rows.map(({ city, filled, open }) => (
                      <label
                        key={city.id}
                        className="flex cursor-pointer flex-col rounded-lg border border-input px-3 py-2.5 hover:bg-secondary has-checked:border-primary has-checked:bg-primary/5 has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 sm:flex-row sm:items-center sm:justify-between sm:gap-2"
                      >
                        <input
                          type="radio"
                          className="sr-only"
                          name="city"
                          value={city.id}
                          required
                          disabled={!open}
                        />
                        <span className="font-medium">{city.name}</span>
                        <span className="text-sm text-muted-foreground tabular-nums">
                          {open ? `${filled}/${entriesPerCity}` : "Paused"}
                        </span>
                      </label>
                    ))}
                  </div>
                  <p className="text-left text-sm leading-normal text-muted-foreground">Pick the city you want to drive in.</p>
                </fieldset>
                <button type="submit" className={btn("primary", "h-12 px-6 text-base")}>
                  Choose your cars
                  <ArrowRight aria-hidden="true" data-icon="inline-end" />
                </button>
                <p className="text-center text-sm text-muted-foreground">
                  You pick your cars next. {inr(preRegPerCar)} per car to pay today.
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}
