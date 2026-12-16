import { ArrowRight } from "lucide-react"
import { BADGE } from "@/components/ui/btn"
import type { City } from "@/lib/speedfest/catalog"
import { cn } from "@/lib/utils"

export type RaceRow = { city: City; filled: number }

/** The city race: cities ranked by entries filled. Tapping a city starts sign-up there. */
export function CitiesSection({ rows, entriesPerCity, entriesPerCar, carCount }: {
  rows: RaceRow[]
  entriesPerCity: number
  entriesPerCar: number
  carCount: number
}) {
  const leaderHasEntries = (rows[0]?.filled ?? 0) > 0
  return (
    <section id="cities" className="scroll-mt-16">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-16 sm:px-6 md:py-24">
        <div className="flex max-w-2xl flex-col gap-3">
          <p className="text-sm font-semibold tracking-widest text-primary uppercase">The city race</p>
          <h2 className="font-display text-4xl leading-none font-extrabold text-balance break-words uppercase italic sm:text-5xl">
            First city to {entriesPerCity} entries starts first
          </h2>
          <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
            Every city has {entriesPerCity} entries: {entriesPerCar} for each of the {carCount} cars. Fill them before the
            others and Speedfest opens in your city first! Tap your city to back it.
          </p>
        </div>
        <ol className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
          {rows.map(({ city, filled }, i) => {
            const leading = i === 0 && leaderHasEntries
            const left = Math.max(0, entriesPerCity - filled)
            const pct = entriesPerCity > 0 ? Math.min(100, (filled / entriesPerCity) * 100) : 0
            return (
              <li key={city.id}>
                <a
                  href={`/register?city=${city.id}`}
                  className="grid grid-cols-[2.75rem_1fr_auto] items-center gap-x-3 gap-y-3 px-4 py-4 outline-none hover:bg-secondary focus-visible:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset sm:grid-cols-[3.5rem_15rem_1fr_auto] sm:gap-x-6 sm:px-6"
                >
                  <span
                    className={cn(
                      "font-display text-3xl leading-none font-extrabold italic",
                      leading ? "text-primary" : "text-foreground",
                    )}
                  >
                    <span className="sr-only">Position</span>P{i + 1}
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-lg font-semibold">{city.name}</span>
                      {leading ? <span className={cn(BADGE, "hidden sm:inline-flex")}>Leading</span> : null}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {left === 0 ? "All entries filled" : `${left} ${left === 1 ? "entry" : "entries"} left`}
                    </span>
                  </span>
                  <span aria-hidden="true" className="order-last col-span-3 flex items-center gap-1 sm:order-none sm:col-span-1">
                    <span className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                      <span
                        className={cn("bar-grow block h-full rounded-full", leading ? "bg-primary" : "bg-foreground")}
                        style={{ width: `${pct}%`, animationDelay: `${i * 60}ms` }}
                      />
                    </span>
                    <span className="chequered h-4 w-6 border border-foreground" />
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    {leading ? <span className={cn(BADGE, "sm:hidden")}>Leading</span> : null}
                    <span className="flex items-center gap-2 tabular-nums">
                      <span className="text-lg font-semibold">
                        {filled}
                        <span className="font-normal text-muted-foreground">/{entriesPerCity}</span>
                      </span>
                      <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
                      <span className="sr-only">Back {city.name}</span>
                    </span>
                  </span>
                </a>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
