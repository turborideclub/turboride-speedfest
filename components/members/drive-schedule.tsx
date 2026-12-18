"use client"

import { ExternalLink, Loader2, Lock, MapPin } from "lucide-react"
import { useId, useState, useTransition } from "react"
import { bookDriveAction } from "@/app/members/actions"
import { btn } from "@/components/ui/btn"
import { cn } from "@/lib/utils"

type Slot = { carId: string; date: string; start: number; end: number }
type Session = { start: number; end: number; label: string }
type Car = { id: string; name: string; confirmed: boolean }

const CARD = "flex flex-col gap-5 rounded-xl border bg-card p-5 sm:p-6"
const BADGE = "inline-flex h-6 w-fit shrink-0 items-center justify-center rounded-4xl border px-2.5 text-sm font-medium whitespace-nowrap"
const STATE_LABEL = { tba: "Dates TBA", locked: "Opens after second payment", open: "Pick now", booked: "Booked" } as const
const STATE_CLASS = {
  tba: "border-border bg-card text-muted-foreground",
  locked: "border-border bg-card text-muted-foreground",
  open: "border-transparent bg-accent text-accent-foreground",
  booked: "border-transparent bg-secondary text-secondary-foreground",
} as const

const dayFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" })
/** "2027-02-06" -> Sat, 6 Feb 2027 */
function dayLabel(ymd: string): string {
  const parts = dayFmt.formatToParts(new Date(`${ymd}T00:00:00Z`))
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? ""
  return `${get("weekday")}, ${get("day")} ${get("month")} ${get("year")}`
}
function time(m: number) {
  const h = Math.floor(m / 60)
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m % 60).padStart(2, "0")} ${h >= 12 ? "pm" : "am"}`
}
const slotLabel = (s: { start: number; end: number }) => `${time(s.start)} to ${time(s.end)}`

export function DriveSchedule({
  regId,
  cityName,
  whose,
  cars,
  balancePaid,
  dates,
  today,
  sessions,
  sessionMinutes,
  locationUrl,
  mine,
  taken,
}: {
  regId: string
  cityName: string
  /** "your" or "Asha's" (a gift) */
  whose: string
  cars: Car[]
  balancePaid: boolean
  dates: string[]
  today: string
  sessions: Session[]
  sessionMinutes: number
  locationUrl: string | null
  mine: Slot[]
  taken: Slot[]
}) {
  const [chosen, setChosen] = useState<string | null>(null)
  const [status, setStatus] = useState("")
  const bookings: Record<string, Slot> = Object.fromEntries(mine.map((m) => [m.carId, m]))
  const bookedCount = cars.filter((c) => bookings[c.id]).length
  const openDates = dates.filter((d) => d >= today)
  const hasDates = openDates.length > 0 && sessions.length > 0
  const canPick = balancePaid && hasDates
  const pickable = cars.filter((c) => c.confirmed)
  const picking = canPick ? (pickable.find((c) => c.id === chosen) ?? pickable.find((c) => !bookings[c.id]) ?? null) : null
  const state = !hasDates && bookedCount < cars.length ? "tba" : balancePaid ? (picking ? "open" : "booked") : "locked"
  const lead =
    state === "tba"
      ? `The dates for ${whose} drive in ${cityName} are to be announced.`
      : `Pick a date and a session for ${cars.length > 1 ? "each car" : "the car"} in ${cityName}.`

  return (
    <div className={CARD}>
      <div className="flex flex-col gap-1">
        <h3 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
          Schedule your drive
          <span className={cn(BADGE, STATE_CLASS[state])}>{STATE_LABEL[state]}</span>
        </h3>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {lead}
          {cars.length > 1 ? ` Each of the ${cars.length} cars is driven in its own ${sessionMinutes}-minute session.` : ""}
        </p>
      </div>

      {locationUrl ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
          <div className="flex items-start gap-3">
            <MapPin className="mt-1 size-4 shrink-0" aria-hidden="true" />
            <div className="flex flex-col gap-0.5">
              <p className="font-semibold">Drive location</p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Where {whose} drive in {cityName} takes place.
              </p>
            </div>
          </div>
          <a href={locationUrl} target="_blank" rel="noopener noreferrer" className={btn("outline", "h-12 px-6 text-base")}>
            Open in Google Maps
            <ExternalLink aria-hidden="true" data-icon="inline-end" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
      ) : null}

      {!balancePaid && hasDates ? (
        <p className="flex items-start gap-3 rounded-lg border bg-muted p-4 leading-relaxed font-medium">
          <Lock className="mt-1 size-4 shrink-0" aria-hidden="true" />
          Scheduling opens once your second payment is done. Pay the balance in the payment schedule above, then pick your date and session here.
        </p>
      ) : null}

      {hasDates || bookedCount > 0 ? (
        <ul className="flex flex-col divide-y rounded-lg border">
          {cars.map((c) => {
            const b = bookings[c.id]
            const isPicking = picking?.id === c.id
            const canChange = canPick && c.confirmed && !isPicking && (!b || b.date >= today)
            return (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-4">
                <div className="flex flex-col gap-0.5">
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {b ? `${dayLabel(b.date)}, ${slotLabel(b)}` : isPicking ? "Pick the date and session below" : "No session picked yet"}
                  </p>
                </div>
                {canChange ? (
                  <button
                    type="button"
                    onClick={() => {
                      setChosen(c.id)
                      setStatus("")
                    }}
                    className={btn("outline", "h-10 px-4")}
                  >
                    {b ? "Change" : "Pick session"}
                    <span className="sr-only"> for the {c.name}</span>
                  </button>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : (
        <>
          <dl className="flex flex-col divide-y rounded-lg border">
            {[
              ["Date", "TBA (to be announced)"],
              ["Time slot", "Pick after the dates are announced"],
              ["City", cityName],
            ].map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-4 p-4">
                <dt className="shrink-0 text-muted-foreground">{k}</dt>
                <dd className="text-right font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="leading-relaxed text-muted-foreground">
            We will email you as soon as the dates for {cityName} are announced. {balancePaid ? "You then" : "Once your second payment is done, you"} pick your date and
            time slot here.
          </p>
        </>
      )}

      {picking ? (
        <PickForm
          key={picking.id}
          regId={regId}
          car={picking}
          cityName={cityName}
          dates={openDates}
          sessions={sessions}
          bookings={bookings}
          taken={taken}
          cars={cars}
          onDone={(msg) => {
            setChosen(null)
            setStatus(msg)
          }}
          onCancel={chosen === picking.id ? () => (setChosen(null), setStatus("")) : undefined}
        />
      ) : null}
      <p role="status" className="leading-relaxed font-medium empty:hidden">
        {status}
      </p>
    </div>
  )
}

function Choices({
  name,
  legend,
  description,
  choices,
  value,
  onChange,
}: {
  name: string
  legend: string
  description: string
  choices: { value: string; label: string; detail?: string; disabled?: boolean }[]
  value: string
  onChange: (v: string) => void
}) {
  const id = useId()
  return (
    <fieldset role="radiogroup" aria-required="true" aria-describedby={id} className="flex flex-col gap-2">
      <legend className="mb-1 font-medium">{legend}</legend>
      <p id={id} className="text-sm text-muted-foreground">
        {description}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {choices.map((c) => (
          <label
            key={c.value}
            className="flex cursor-pointer items-center gap-3 rounded-lg border border-input bg-card px-4 py-3 has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50 has-disabled:cursor-not-allowed has-disabled:bg-muted has-disabled:text-muted-foreground"
          >
            <input
              type="radio"
              name={name}
              value={c.value}
              checked={value === c.value}
              disabled={c.disabled}
              onChange={() => onChange(c.value)}
              className="peer sr-only"
            />
            <span aria-hidden="true" className="size-4 shrink-0 rounded-full border border-input bg-card peer-checked:border-5 peer-checked:border-primary" />
            <span className="flex flex-col">
              <span className="font-medium">{c.label}</span>
              {c.detail ? <span className="text-sm text-muted-foreground">{c.detail}</span> : null}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function PickForm({
  regId,
  car,
  cityName,
  dates,
  sessions,
  bookings,
  taken,
  cars,
  onDone,
  onCancel,
}: {
  regId: string
  car: Car
  cityName: string
  dates: string[]
  sessions: Session[]
  bookings: Record<string, Slot>
  taken: Slot[]
  cars: Car[]
  onDone: (msg: string) => void
  onCancel?: () => void
}) {
  const current = bookings[car.id] ?? null
  const [date, setDate] = useState(current && dates.includes(current.date) ? current.date : "")
  const [start, setStart] = useState(current ? String(current.start) : "")
  const [error, setError] = useState("")
  const [pending, startTransition] = useTransition()
  const session = sessions.find((s) => String(s.start) === start) ?? null

  const conflict = (d: string, s: Session): string | null => {
    const own = Object.values(bookings).find((b) => b.carId !== car.id && b.date === d && b.start < s.end && s.start < b.end)
    if (own) return `Booked for the ${cars.find((c) => c.id === own.carId)?.name ?? "other car"}`
    const other = taken.some((t) => t.carId === car.id && t.date === d && t.start < s.end && s.start < t.end)
    return other ? "Taken" : null
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!date) return setError("Pick a date.")
    if (!session || conflict(date, session)) return setError("Pick a session.")
    setError("")
    startTransition(async () => {
      const r = await bookDriveAction(regId, car.id, date, session.start)
      if (r.ok) onDone(r.message ?? "Booked.")
      else setError(r.error)
    })
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-5">
      <h4 className="font-semibold">
        {current ? "Change" : "Pick"} the session for the {car.name}
      </h4>
      <Choices
        name={`drive-date-${car.id}`}
        legend="Date"
        description={`The Speedfest dates in ${cityName}.`}
        choices={dates.map((d) => ({ value: d, label: dayLabel(d) }))}
        value={date}
        onChange={(d) => {
          setDate(d)
          if (session && conflict(d, session)) setStart("")
          setError("")
        }}
      />
      <Choices
        name={`drive-session-${car.id}`}
        legend="Session"
        description={date ? `The ${car.name} takes one driver in each session on ${dayLabel(date)}.` : "Pick a date first to see the sessions."}
        choices={sessions.map((s) => {
          const c = date ? conflict(date, s) : null
          return { value: String(s.start), label: slotLabel(s), detail: date ? (c ?? "Available") : undefined, disabled: !date || c !== null }
        })}
        value={start}
        onChange={(v) => {
          setStart(v)
          setError("")
        }}
      />
      <p role="alert" className="text-sm font-medium text-destructive empty:hidden">
        {error}
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className={btn("primary", "h-12 px-6 text-base")}>
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
          {current ? "Save new date and time" : "Confirm date and time"}
        </button>
        {onCancel ? (
          <button type="button" onClick={onCancel} className={btn("outline", "h-12 px-6 text-base")}>
            {current ? "Keep this session" : "Not now"}
          </button>
        ) : null}
      </div>
    </form>
  )
}
