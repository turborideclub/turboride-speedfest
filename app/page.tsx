import { after } from "next/server"
import { reconcileInBackground } from "@/lib/speedfest/registrations"
import { AboutSection } from "@/components/landing/about"
import { CarsSection } from "@/components/landing/cars"
import { CitiesSection } from "@/components/landing/cities"
import { ClosingCta } from "@/components/landing/closing-cta"
import { FaqSection } from "@/components/landing/faq"
import { Hero } from "@/components/landing/hero"
import { HowItWorks } from "@/components/landing/how-it-works"
import { PerksSection } from "@/components/landing/perks"
import { RegisterTeaser } from "@/components/landing/register-teaser"
import { SiteFooter } from "@/components/landing/site-footer"
import { SpotAlerts } from "@/components/landing/spot-alerts"
import { SiteHeader } from "@/components/landing/site-header"
import { CARS, CITIES, inr, inrK } from "@/lib/speedfest/catalog"
import { getCityStates, getConfig } from "@/lib/speedfest/config"
import { buildFaq } from "@/lib/speedfest/faq"
import { getSeatCountsSafe, rankCities } from "@/lib/speedfest/seats"

// Live seat counts: always render on request.
export const dynamic = "force-dynamic"

export default async function HomePage() {
  after(reconcileInBackground)
  const [cfg, seats, states] = await Promise.all([getConfig(), getSeatCountsSafe(), getCityStates()])
  const entriesPerCity = cfg.entriesPerCar * CARS.length
  const rows = rankCities(seats)
  const price = {
    pricePerCar: cfg.pricePerCar,
    discountPercent: cfg.discountPercent,
    preRegPerCar: cfg.preRegPerCar,
    secondPercent: cfg.secondPercent,
    comboDiscountPercent: cfg.comboDiscountPercent,
  }

  return (
    <>
      <SiteHeader />
      <main>
        <Hero
          preRegLabel={inr(cfg.preRegPerCar)}
          cityCount={CITIES.length}
          entriesPerCity={entriesPerCity}
          stats={[
            { value: `1 to ${CARS.length}`, label: "supercars, you choose" },
            { value: "5 laps", label: "in every car" },
            { value: inrK(cfg.pricePerCar), label: "per car" },
            cfg.discountPercent > 0
              ? { value: `${cfg.discountPercent}% off`, label: "when you pre-register" }
              : { value: inr(cfg.preRegPerCar), label: "to pre-register" },
          ]}
        />
        <CarsSection preRegPerCar={cfg.preRegPerCar} />
        <CitiesSection rows={rows} entriesPerCity={entriesPerCity} entriesPerCar={cfg.entriesPerCar} carCount={CARS.length} />
        <PerksSection />
        <HowItWorks cfg={price} maxCars={CARS.length} entriesPerCity={entriesPerCity} />
        <AboutSection />
        <RegisterTeaser
          rows={rows.map((r) => ({ ...r, open: !!states[r.city.id]?.preregOpen }))}
          entriesPerCity={entriesPerCity}
          preRegPerCar={cfg.preRegPerCar}
          discountPercent={cfg.discountPercent}
          secondPercent={cfg.secondPercent}
          paused={cfg.bookingsPaused}
        />
        <FaqSection items={buildFaq({ ...price, entriesPerCar: cfg.entriesPerCar, daysToFill: cfg.daysToFill }, CARS.length)} />
        <ClosingCta />
      </main>
      <SiteFooter />
      <SpotAlerts />
    </>
  )
}
