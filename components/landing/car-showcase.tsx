"use client"

import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react"
import { useState } from "react"
import { btn } from "@/components/ui/btn"
import { CARS, inr, inrShort } from "@/lib/speedfest/catalog"
import { cn } from "@/lib/utils"

const ARROW =
  "size-11 shrink-0 items-center justify-center rounded-full border border-input bg-card text-foreground transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"

/** Car tabs + studio carousel + spec strip, as in the prototype. */
export function CarShowcase({ preRegPerCar }: { preRegPerCar: number }) {
  const [index, setIndex] = useState(0)
  const car = CARS[index]
  const go = (d: number) => setIndex((i) => (i + d + CARS.length) % CARS.length)
  const prev = CARS[(index - 1 + CARS.length) % CARS.length]
  const next = CARS[(index + 1) % CARS.length]
  const specs = [
    { label: "0 to 100 km/h", value: `${car.specs.zeroToHundredSec} s` },
    { label: "Top speed", value: `${car.specs.topSpeedKmh} km/h` },
    { label: "Power", value: `${car.specs.powerHp} hp` },
    { label: "Value", value: inrShort(car.specs.valueInr) },
  ]
  return (
    <div className="border-y bg-card">
      <div role="group" aria-label="Choose a car to view" className="flex gap-6 overflow-x-auto border-b px-4 sm:justify-center sm:gap-10">
        {CARS.map((c, i) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={i === index}
            onClick={() => setIndex(i)}
            className={cn(
              "shrink-0 border-b-2 py-4 text-base font-semibold whitespace-nowrap transition-colors focus-visible:text-primary focus-visible:outline-none",
              i === index ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {c.brand}
          </button>
        ))}
      </div>
      <div className="relative isolate overflow-hidden bg-card">
        <p
          key={car.id}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-4 text-center font-display text-[22vw] leading-none font-extrabold whitespace-nowrap text-secondary italic select-none motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500 lg:top-6 lg:text-[clamp(13rem,18vw,22rem)]"
        >
          {car.brand}
        </p>
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-b from-card to-secondary" />
        <div aria-hidden="true" className="pointer-events-none absolute bottom-6 left-0 hidden h-64 w-[9vw] overflow-hidden lg:block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" loading="lazy" width={1344} height={470} className="absolute right-0 bottom-0 h-auto w-[40rem] max-w-none opacity-40 mix-blend-multiply" src={prev.studioImage} />
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute right-0 bottom-6 hidden h-64 w-[9vw] overflow-hidden lg:block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" loading="lazy" width={1344} height={470} className="absolute bottom-0 left-0 h-auto w-[40rem] max-w-none opacity-40 mix-blend-multiply" src={next.studioImage} />
        </div>
        <div className="relative mx-auto grid w-full max-w-7xl pt-16 pb-6 sm:pt-28 lg:w-[72vw] lg:pt-40">
          {CARS.map((c, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={c.id}
              alt={i === index ? `${c.name}, side view` : ""}
              aria-hidden={i !== index}
              loading={i === 0 ? "eager" : "lazy"}
              width={1344}
              height={470}
              className={cn(
                "col-start-1 row-start-1 h-auto w-full mix-blend-multiply transition-[opacity,translate] duration-500 ease-out motion-reduce:transition-none",
                i === index ? "opacity-100" : i < index ? "-translate-x-16 opacity-0" : "translate-x-16 opacity-0",
              )}
              src={c.studioImage}
            />
          ))}
        </div>
        <button type="button" aria-label="Previous car" onClick={() => go(-1)} className={cn(ARROW, "absolute top-1/2 left-[10vw] hidden lg:flex")}>
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        <button type="button" aria-label="Next car" onClick={() => go(1)} className={cn(ARROW, "absolute top-1/2 right-[10vw] hidden lg:flex")}>
          <ChevronRight className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className="flex flex-col items-center gap-8 border-t px-4 py-8 sm:px-6">
        <p className="sr-only" aria-live="polite">
          Showing {car.name}
        </p>
        <div className="flex w-full flex-col items-center gap-6 xl:flex-row xl:justify-center xl:gap-8">
          <div className="flex w-full items-center justify-between gap-4 lg:w-auto lg:justify-center">
            <button type="button" aria-label="Previous car" onClick={() => go(-1)} className={cn(ARROW, "flex lg:hidden")}>
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <h3 className="flex flex-col gap-1 text-center xl:text-right">
              <span className="text-base text-muted-foreground">{car.brand}</span>
              <span className="font-display text-4xl leading-none font-extrabold uppercase italic">{car.model}</span>
            </h3>
            <button type="button" aria-label="Next car" onClick={() => go(1)} className={cn(ARROW, "flex lg:hidden")}>
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </div>
          <dl className="grid w-full max-w-md grid-cols-2 gap-y-6 sm:flex sm:w-auto sm:max-w-none sm:divide-x">
            {specs.map((s) => (
              <div key={s.label} className="flex flex-col items-center gap-1 px-6">
                <dt className="order-last text-sm whitespace-nowrap text-muted-foreground">{s.label}</dt>
                <dd className="font-display text-3xl leading-none font-extrabold whitespace-nowrap tabular-nums italic">{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <a href="#register" className={btn("primary", "h-12 w-full px-8 text-base sm:w-auto")}>
          Pre-register for {inr(preRegPerCar)}
          <ArrowRight aria-hidden="true" data-icon="inline-end" />
        </a>
      </div>
    </div>
  )
}
