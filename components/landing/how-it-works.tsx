import { inr } from "@/lib/speedfest/catalog"
import { quote, type PriceConfig } from "@/lib/speedfest/pricing"
import { PriceCalculator } from "./price-calculator"
export function HowItWorks({ cfg, maxCars, entriesPerCity }: { cfg: PriceConfig; maxCars: number; entriesPerCity: number }) {
  const one = quote(1, cfg)
  return (
    <section id="how-it-works" className="scroll-mt-16">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-16 sm:px-6 md:py-24">
        <div className="flex max-w-2xl flex-col gap-3">
          <p className="text-sm font-semibold tracking-widest text-primary uppercase">
            How it works
          </p>
          <h2 className="font-display text-4xl leading-none font-extrabold text-balance break-words uppercase italic sm:text-5xl">
            Two payments. Start with {inr(cfg.preRegPerCar)} per car.
          </h2>
          <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
            {inr(cfg.preRegPerCar)} per car holds your spot today. You pay the balance only when your city fills its {entriesPerCity} entries, and nothing on event day.
          </p>
        </div>
        <div className="grid gap-8 lg:grid-cols-[1fr_24rem] lg:items-start">
          <ol className="flex flex-col gap-4">
            <li className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl border bg-card p-5 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:gap-x-6 sm:p-6">
              <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-full bg-foreground font-display text-xl font-extrabold text-background italic">
                1
              </span>
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold tracking-wide text-primary uppercase">
                  Today
                </p>
                <h3 className="text-xl font-semibold">
                  Pick your city and your cars
                </h3>
                <p className="leading-relaxed text-muted-foreground">
                  Choose 1 to 5 cars and hold your spot in each.
                </p>
              </div>
              <p className="col-start-2 flex items-baseline gap-2 sm:col-start-3 sm:flex-col sm:items-end sm:gap-1">
                <span className="font-display text-4xl leading-none font-extrabold italic">
                  {inr(one.preReg)}
                </span>
                <span className="text-sm text-muted-foreground">
                  per car
                </span>
              </p>
            </li>
            <li className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl border bg-card p-5 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:gap-x-6 sm:p-6">
              <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-full bg-foreground font-display text-xl font-extrabold text-background italic">
                2
              </span>
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold tracking-wide text-primary uppercase">
                  When your city fills its {entriesPerCity} entries
                </p>
                <h3 className="text-xl font-semibold">
                  Your city is on
                </h3>
                <p className="leading-relaxed text-muted-foreground">
                  Your second payment is due only now. It is the balance, and it confirms your drive.
                </p>
              </div>
              <p className="col-start-2 flex items-baseline gap-2 sm:col-start-3 sm:flex-col sm:items-end sm:gap-1">
                <span className="font-display text-4xl leading-none font-extrabold italic">
                  {inr(one.balance)}
                </span>
                <span className="text-sm text-muted-foreground">
                  per car
                </span>
              </p>
            </li>
            <li className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl border bg-card p-5 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:gap-x-6 sm:p-6">
              <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-full bg-foreground font-display text-xl font-extrabold text-background italic">
                3
              </span>
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold tracking-wide text-primary uppercase">
                  On event day
                </p>
                <h3 className="text-xl font-semibold">
                  Just drive
                </h3>
                <p className="leading-relaxed text-muted-foreground">
                  Nothing to pay at the event. Take your cars out.
                </p>
              </div>
              <p className="col-start-2 flex items-baseline gap-2 sm:col-start-3 sm:flex-col sm:items-end sm:gap-1">
                <span className="font-display text-4xl leading-none font-extrabold italic">
                  ₹0
                </span>
              </p>
            </li>
          </ol>
          <PriceCalculator cfg={cfg} maxCars={maxCars} entriesPerCity={entriesPerCity} />
        </div>
      </div>
    </section>
  )
}
