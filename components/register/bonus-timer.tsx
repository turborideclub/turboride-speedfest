"use client"

import { Gift } from "lucide-react"
import { useEffect, useState } from "react"

/** Time left until `endsAt` (a Date.now() value), split for display. Stops at zero. */
function useCountdown(endsAt: number) {
  const [left, setLeft] = useState(() => Math.max(0, endsAt - Date.now()))
  useEffect(() => {
    let frame = requestAnimationFrame(function tick() {
      const now = Math.max(0, endsAt - Date.now())
      setLeft(now)
      if (now > 0) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [endsAt])
  const pad = (n: number, len: number) => String(Math.floor(n)).padStart(len, "0")
  return { min: pad(left / 60_000, 2), sec: pad((left % 60_000) / 1000, 2), ms: pad(left % 1000, 3) }
}

const DIGITS = "font-display text-5xl leading-none font-extrabold text-primary tabular-nums italic sm:text-6xl"

/** The large Min : Sec : Ms clock. */
export function BonusCountdown({ endsAt }: { endsAt: number }) {
  const t = useCountdown(endsAt)
  return (
    <div role="timer" aria-live="off" aria-label="Time left to claim your bonuses" className="flex items-start gap-2">
      {[
        { label: "Min", value: t.min, width: "min-w-[2ch]", hide: "" },
        { label: "Sec", value: t.sec, width: "min-w-[2ch]", hide: "" },
        { label: "Ms", value: t.ms, width: "min-w-[3ch]", hide: "motion-reduce:hidden" },
      ].map((p, i) => (
        <div key={p.label} className={`flex items-start gap-2 ${p.hide}`}>
          {i > 0 ? (
            <span aria-hidden="true" className={DIGITS}>
              :
            </span>
          ) : null}
          <span className="flex flex-col gap-1">
            <span className={`${DIGITS} ${p.width}`}>{p.value}</span>
            <span className="text-sm font-semibold tracking-wide uppercase">{p.label}</span>
          </span>
        </div>
      ))}
    </div>
  )
}

/** The reminder above the pay button. */
export function BonusNotice({ endsAt, note }: { endsAt: number; note: string | null }) {
  const t = useCountdown(endsAt)
  return (
    <p className="flex items-start gap-3 rounded-lg border border-primary bg-band-primary px-4 py-3 font-medium text-pretty">
      <Gift className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
      <span>
        Pay within{" "}
        <span role="timer" aria-live="off" className="font-semibold whitespace-nowrap text-primary tabular-nums">
          {t.min}:{t.sec}
          <span className="motion-reduce:hidden">:{t.ms}</span>
        </span>{" "}
        to keep your bonuses.
        {note ? <span className="block text-primary">{note}</span> : null}
      </span>
    </p>
  )
}
