import { after } from "next/server"
import { reconcileInBackground } from "@/lib/speedfest/registrations"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { SiteFooter } from "@/components/landing/site-footer"
import { SpotAlerts } from "@/components/landing/spot-alerts"
import { RegisterForm } from "@/components/register/register-form"
import { SimpleHeader } from "@/components/register/simple-header"
import { CARS, getCity } from "@/lib/speedfest/catalog"
import { getCityStates, getConfig } from "@/lib/speedfest/config"
import { getSeatCountsSafe } from "@/lib/speedfest/seats"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Pre-register | Turboride Speedfest" }

export default async function RegisterPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  after(reconcileInBackground)
  const city = getCity(typeof sp.city === "string" ? sp.city : "")
  if (!city) redirect("/#register")

  const [cfg, seats, states] = await Promise.all([getConfig(), getSeatCountsSafe(), getCityStates()])
  const state = states[city.id]
  const capacity = cfg.entriesPerCar + cfg.bufferPerCar
  const citySeats = seats[city.id]
  const closed = cfg.bookingsPaused || !state?.preregOpen

  return (
    <>
      <SimpleHeader />
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
        {closed ? (
          <div className="flex max-w-2xl flex-col gap-3">
            <p className="text-sm font-semibold tracking-widest text-primary uppercase">Pre-register</p>
            <h1 className="font-display text-4xl leading-none font-extrabold uppercase italic sm:text-5xl">Paused for now</h1>
            <p className="text-lg leading-relaxed text-muted-foreground">
              Pre-registration in {city.name} is paused right now. Please check back soon, or pick another city.
            </p>
            <a className="font-medium underline underline-offset-4 hover:text-primary" href="/#register">
              Choose another city
            </a>
          </div>
        ) : (
          <RegisterForm
            city={{ id: city.id, name: city.name, filled: citySeats?.filled ?? 0 }}
            cars={CARS.map((c) => ({
              id: c.id,
              // Shown against the 50 public entries; the buffer quietly absorbs refunds.
              left: Math.max(0, Math.min(cfg.entriesPerCar, capacity - (citySeats?.perCar[c.id] ?? 0))),
              paused: state.pausedCars.includes(c.id),
            }))}
            price={{
              pricePerCar: cfg.pricePerCar,
              discountPercent: cfg.discountPercent,
              preRegPerCar: cfg.preRegPerCar,
              secondPercent: cfg.secondPercent,
              comboDiscountPercent: cfg.comboDiscountPercent,
              gstPercent: cfg.gstPercent,
            }}
            entriesPerCar={cfg.entriesPerCar}
            entriesPerCity={cfg.entriesPerCar * CARS.length}
            daysToFill={cfg.daysToFill}
            giftingEnabled={cfg.giftingEnabled}
          />
        )}
      </main>
      <SiteFooter />
      <SpotAlerts />
    </>
  )
}
