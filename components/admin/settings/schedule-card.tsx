"use client"

import { X } from "lucide-react"
import { useState, useTransition } from "react"
import { saveScheduleAction } from "@/app/admin/actions"
import { btn, INPUT, LABEL } from "@/components/ui/btn"
import type { CitySchedule } from "@/lib/speedfest/admin/settings"
import { fmtEventDate } from "@/lib/speedfest/admin/format"
import { sessionsFor, type WorkingDay } from "@/lib/speedfest/schedule"
import { Card, Notice, SELECT, Switch } from "../ui"

type Opt = { id: string; name: string }

export function ScheduleCard({
  cities,
  schedules,
  workingDay,
  paidSeatsPerCar,
}: {
  cities: Opt[]
  schedules: Record<string, CitySchedule>
  workingDay: WorkingDay
  paidSeatsPerCar: number
}) {
  const [all, setAll] = useState(schedules)
  const [cityId, setCityId] = useState(cities[0]?.id ?? "")
  const [newDate, setNewDate] = useState("")
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null)
  const [pending, start] = useTransition()

  const city = cities.find((c) => c.id === cityId)
  const s = all[cityId] ?? { id: cityId, dates: [], locationUrl: "", showLocation: false }
  const update = (patch: Partial<CitySchedule>) => setAll({ ...all, [cityId]: { ...s, ...patch } })

  const perDay = sessionsFor(workingDay).length
  const perCar = s.dates.length * perDay
  const short = perCar < paidSeatsPerCar
  const moreDays = perDay > 0 ? Math.ceil((paidSeatsPerCar - perCar) / perDay) : 0

  const save = () =>
    start(async () => {
      setMsg(null)
      const r = await saveScheduleAction({ city: cityId, dates: s.dates, locationUrl: s.locationUrl, showLocation: s.showLocation }).catch(() => ({
        ok: false as const,
        error: "Something went wrong. Please try again.",
      }))
      setMsg(r.ok ? { tone: "ok", text: r.message } : { tone: "error", text: r.error })
    })

  return (
    <Card
      title="Event schedule"
      lead="The event dates and drive location in each city. Drivers pick a session on these dates in the members area, once the second payment is done."
    >
      <div className="flex flex-col gap-2">
        <label htmlFor="sc-city" className={LABEL}>
          City
        </label>
        <select
          id="sc-city"
          value={cityId}
          onChange={(e) => {
            setCityId(e.target.value)
            setMsg(null)
          }}
          className={SELECT}
        >
          {cities.map((c) => {
            const x = all[c.id]
            return (
              <option key={c.id} value={c.id}>
                {c.name} ({x?.dates.length ?? 0} date{x?.dates.length === 1 ? "" : "s"}, location {x?.showLocation ? "shown" : "not shown"})
              </option>
            )
          })}
        </select>
      </div>

      <div className="flex flex-col gap-2">
        <p className={LABEL}>Event dates in {city?.name}</p>
        {s.dates.length ? (
          <ul className="flex flex-wrap gap-2">
            {s.dates.map((d) => (
              <li key={d} className="flex items-center gap-1 rounded-full bg-muted py-1 pr-1 pl-3 text-sm font-medium">
                {fmtEventDate(d)}
                <button
                  type="button"
                  onClick={() => update({ dates: s.dates.filter((x) => x !== d) })}
                  className="rounded-full p-1 text-muted-foreground hover:bg-background hover:text-foreground"
                  aria-label={`Remove ${fmtEventDate(d)} from ${city?.name}`}
                >
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No dates yet.</p>
        )}
        <p className="text-sm leading-relaxed text-muted-foreground">
          {s.dates.length} date{s.dates.length === 1 ? "" : "s"} × {perDay} sessions: each car can take {perCar} bookings in {city?.name}.
          {short && perDay > 0
            ? ` That is short of the ${paidSeatsPerCar} paid seats per car. Add ${moreDays} more date${moreDays === 1 ? "" : "s"}.`
            : " That covers every paid seat."}
        </p>
        <div className="flex gap-2">
          <label htmlFor="sc-new-date" className="sr-only">
            Add a date in {city?.name}
          </label>
          <input id="sc-new-date" type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} className={INPUT} />
          <button
            type="button"
            disabled={!newDate || s.dates.includes(newDate)}
            onClick={() => {
              update({ dates: [...s.dates, newDate].sort() })
              setNewDate("")
            }}
            className={btn("outline", "h-11 px-4")}
          >
            Add date
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t pt-5">
        <label htmlFor="sc-url" className={LABEL}>
          Drive location in {city?.name}: Google Maps link
        </label>
        <input
          id="sc-url"
          type="url"
          inputMode="url"
          placeholder="https://maps.app.goo.gl/…"
          value={s.locationUrl}
          onChange={(e) => update({ locationUrl: e.target.value })}
          className={INPUT}
        />
        <p className="text-sm text-muted-foreground">Paste the share link of the venue from Google Maps.</p>
        <div className="flex items-start justify-between gap-4 pt-2">
          <div className="flex flex-col gap-0.5">
            <p className="font-medium">Show in the members area</p>
            <p className="text-sm text-muted-foreground">Members booked in {city?.name} see a button that opens this location in Google Maps.</p>
          </div>
          <Switch checked={s.showLocation} onChange={(x) => update({ showLocation: x })} label={`Show the location in ${city?.name}`} />
        </div>
      </div>

      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
      <button type="button" disabled={pending} onClick={save} className={btn("primary", "h-11 self-start px-5")}>
        {pending ? "Saving…" : `Save ${city?.name ?? ""}`}
      </button>
    </Card>
  )
}
