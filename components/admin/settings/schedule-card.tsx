"use client"

import { X } from "lucide-react"
import { useState, useTransition } from "react"
import { announceCityAction, saveScheduleAction } from "@/app/admin/actions"
import { btn, INPUT, LABEL } from "@/components/ui/btn"
import type { CitySchedule } from "@/lib/speedfest/admin/settings"
import { fmtDate, fmtEventDate } from "@/lib/speedfest/admin/format"
import { sessionsFor, type WorkingDay } from "@/lib/speedfest/schedule"
import { Card, Notice, SELECT, Switch } from "../ui"

type Opt = { id: string; name: string }

export function ScheduleCard({
  cities,
  schedules,
  workingDay,
  paidSeatsPerCar,
  drivers,
}: {
  cities: Opt[]
  schedules: Record<string, CitySchedule>
  workingDay: WorkingDay
  paidSeatsPerCar: number
  /** Drivers with a paid booking, per city. */
  drivers: Record<string, number>
}) {
  const [all, setAll] = useState(schedules)
  const [saved, setSaved] = useState(schedules)
  const [confirming, setConfirming] = useState(false)
  const [cityId, setCityId] = useState(cities[0]?.id ?? "")
  const [newDate, setNewDate] = useState("")
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null)
  const [pending, start] = useTransition()

  const city = cities.find((c) => c.id === cityId)
  const empty: CitySchedule = { id: cityId, dates: [], locationUrl: "", showLocation: false, venue: "", announcedAt: null, filledAt: null }
  const s = all[cityId] ?? empty
  const last = saved[cityId] ?? empty
  const dirty =
    s.dates.join() !== last.dates.join() || s.locationUrl !== last.locationUrl || s.showLocation !== last.showLocation || s.venue !== last.venue
  const canAnnounce = last.dates.length > 0 && last.venue.trim().length > 0
  const n = drivers[cityId] ?? 0
  const update = (patch: Partial<CitySchedule>) => setAll({ ...all, [cityId]: { ...s, ...patch } })

  const perDay = sessionsFor(workingDay).length
  const perCar = s.dates.length * perDay
  const short = perCar < paidSeatsPerCar
  const moreDays = perDay > 0 ? Math.ceil((paidSeatsPerCar - perCar) / perDay) : 0

  const save = () =>
    start(async () => {
      setMsg(null)
      const r = await saveScheduleAction({ city: cityId, dates: s.dates, locationUrl: s.locationUrl, showLocation: s.showLocation, venue: s.venue }).catch(
        () => ({
          ok: false as const,
          error: "Something went wrong. Please try again.",
        }),
      )
      if (r.ok) setSaved({ ...saved, [cityId]: { ...s, venue: s.venue.trim().replace(/\s+/g, " ") } })
      setMsg(r.ok ? { tone: "ok", text: r.message } : { tone: "error", text: r.error })
    })

  const announce = () =>
    start(async () => {
      setMsg(null)
      const r = await announceCityAction(cityId).catch(() => ({ ok: false as const, error: "Something went wrong. Please try again." }))
      setConfirming(false)
      if (r.ok) {
        const now = new Date().toISOString()
        setAll({ ...all, [cityId]: { ...s, announcedAt: now } })
        setSaved({ ...saved, [cityId]: { ...last, announcedAt: now } })
      }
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
            setConfirming(false)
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
        <label htmlFor="sc-venue" className={LABEL}>
          Venue in {city?.name}
        </label>
        <input
          id="sc-venue"
          maxLength={160}
          placeholder="Name and area of the venue"
          value={s.venue}
          onChange={(e) => update({ venue: e.target.value })}
          className={INPUT}
        />
        <p className="text-sm text-muted-foreground">Goes into the &quot;Venue and date announced&quot; and event reminder emails.</p>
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

      <div className="flex flex-col gap-3 border-t pt-5">
        <div className="flex flex-col gap-1">
          <p className="font-medium">Announce the venue and date</p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Emails the {n} driver{n === 1 ? "" : "s"} in {city?.name} the saved dates and venue. Each driver gets the same details once; if you change
            them, announce again to send the update.
            {last.announcedAt ? ` Last announced on ${fmtDate(last.announcedAt)}.` : " Not announced yet."}
          </p>
        </div>
        {confirming ? (
          <div className="flex flex-col gap-3 rounded-lg border bg-band-primary p-4">
            <p className="font-medium">
              Email {n} driver{n === 1 ? "" : "s"} in {city?.name} now? Dates: {last.dates.map(fmtEventDate).join(", ")}. Venue: {last.venue}.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={pending} onClick={announce} className={btn("primary", "h-11 px-5")}>
                {pending ? "Sending…" : `Yes, email ${n} driver${n === 1 ? "" : "s"}`}
              </button>
              <button type="button" disabled={pending} onClick={() => setConfirming(false)} className={btn("outline", "h-11 px-5")}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={pending || dirty || !canAnnounce}
            onClick={() => {
              setMsg(null)
              setConfirming(true)
            }}
            className={btn("outline", "h-11 self-start px-5")}
          >
            Announce to drivers
          </button>
        )}
        {dirty ? (
          <p className="text-sm text-muted-foreground">Save {city?.name} first, then announce.</p>
        ) : !canAnnounce ? (
          <p className="text-sm text-muted-foreground">Add at least one date and the venue, and save, to announce.</p>
        ) : null}
      </div>
    </Card>
  )
}
