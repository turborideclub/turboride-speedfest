"use client"

import { Flag } from "lucide-react"
import { useEffect, useState } from "react"
import type { SpotAlert } from "@/lib/speedfest/spot-alert"

const MAX_PER_VISIT = 3
const FIRST_DELAY = { min: 45, max: 60 }
const GAP = { min: 75, max: 140 }
const VISIBLE_SECONDS = 7

function between({ min, max }: { min: number; max: number }) {
  return (min + Math.random() * (max - min)) * 1000
}

/** A small "Asha just picked the Ferrari 488" alert, from real recent sign-ups only. */
export function SpotAlerts() {
  const [current, setCurrent] = useState<SpotAlert | null>(null)

  useEffect(() => {
    let timer: number | undefined
    let cancelled = false
    let queue: SpotAlert[] = []
    let shown = 0

    const schedule = (ms: number) => {
      timer = window.setTimeout(() => {
        if (cancelled) return
        if (document.hidden) return schedule(5000)
        const next = queue[shown]
        if (!next) return
        shown += 1
        setCurrent(next)
        timer = window.setTimeout(() => {
          setCurrent(null)
          if (shown < Math.min(MAX_PER_VISIT, queue.length)) schedule(between(GAP))
        }, VISIBLE_SECONDS * 1000)
      }, ms)
    }

    fetch("/api/spot-alerts")
      .then((r) => (r.ok ? r.json() : { alerts: [] }))
      .then((d: { alerts?: SpotAlert[] }) => {
        if (cancelled) return
        queue = [...(d.alerts ?? [])].sort(() => Math.random() - 0.5).slice(0, MAX_PER_VISIT)
        if (queue.length) schedule(between(FIRST_DELAY))
      })
      .catch(() => {})

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [])

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex sm:right-auto sm:bottom-6 sm:left-6">
      {current ? (
        <div
          key={current.id}
          className="pointer-events-auto flex w-full items-center gap-3 rounded-xl border bg-card p-3 pr-4 text-card-foreground shadow-lg motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-500 sm:w-96"
        >
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
            <Flag className="size-5" />
          </span>
          <p className="flex min-w-0 flex-1 flex-col leading-snug">
            <span className="font-semibold">
              {current.firstName} {current.recent ? "just picked" : "picked"} the {current.carName}
            </span>
            <span className="text-sm text-muted-foreground">
              Only {current.entriesLeft} of {current.entriesPerCar} left in {current.cityName}
            </span>
          </p>
        </div>
      ) : null}
    </div>
  )
}
