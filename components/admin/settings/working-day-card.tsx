"use client"

import { useState, useTransition } from "react"
import { saveWorkingDayAction } from "@/app/admin/actions"
import { btn, INPUT, LABEL } from "@/components/ui/btn"
import { formatTime, sessionsFor, toMinutes, validateWorkingDay, type WorkingDay } from "@/lib/speedfest/schedule"
import { Card, Notice } from "../ui"

export function WorkingDayCard({ initial, carCount }: { initial: WorkingDay; carCount: number }) {
  const [d, setD] = useState(initial)
  const [len, setLen] = useState(String(initial.sessionMinutes))
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null)
  const [pending, start] = useTransition()
  const day = { ...d, sessionMinutes: Number(len) || 0 }
  const problem = validateWorkingDay(day)
  const sessions = problem ? [] : sessionsFor(day)
  const ls = toMinutes(day.lunchStart)
  const le = toMinutes(day.lunchEnd)

  const save = () =>
    start(async () => {
      setMsg(null)
      const r = await saveWorkingDayAction(day).catch(() => ({ ok: false as const, error: "Something went wrong. Please try again." }))
      setMsg(r.ok ? { tone: "ok", text: r.message } : { tone: "error", text: r.error })
    })

  const time = (key: keyof Omit<WorkingDay, "sessionMinutes">, label: string) => (
    <div className="flex flex-col gap-2">
      <label htmlFor={`wd-${key}`} className={LABEL}>
        {label}
      </label>
      <input id={`wd-${key}`} type="time" step={300} value={d[key]} onChange={(e) => setD({ ...d, [key]: e.target.value })} className={INPUT} />
    </div>
  )

  return (
    <Card
      title="Working day and sessions"
      lead={`Used on every event date, in every city. A session takes ${carCount} drivers, one in each car, so a car is never booked twice in the same session.`}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {time("dayStart", "Day starts")}
        {time("dayEnd", "Day ends")}
        {time("lunchStart", "Lunch break starts")}
        {time("lunchEnd", "Lunch break ends")}
        <div className="flex flex-col gap-2">
          <label htmlFor="wd-len" className={LABEL}>
            Session length (minutes)
          </label>
          <input id="wd-len" inputMode="numeric" value={len} onChange={(e) => setLen(e.target.value.replace(/\D/g, "").slice(0, 3))} className={INPUT} />
          <p className="text-sm text-muted-foreground">One driver has one car for the whole session.</p>
        </div>
      </div>

      {problem ? (
        <Notice tone="error">{problem}</Notice>
      ) : (
        <>
          <dl className="divide-y rounded-lg border text-sm">
            <Line label="Sessions a day" value={String(sessions.length)} />
            <Line label="Drivers in a session, one in each car" value={String(carCount)} />
            <Line label="Bookings a day, at the most" value={`${sessions.length} × ${carCount} cars = ${sessions.length * carCount}`} />
            <Line label="Bookings for each car, a day" value={String(sessions.length)} />
          </dl>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">
              The {sessions.length} sessions{ls !== null && le !== null && le > ls ? `, with a break from ${formatTime(ls)} to ${formatTime(le)}` : ""}
            </p>
            <ul className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
              {sessions.map((x) => (
                <li key={x.start} className="rounded-md bg-muted px-3 py-1.5 text-sm">
                  {x.label}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      <p className="text-sm text-muted-foreground">Drivers who already picked a session keep it, even if you change the working day later.</p>
      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
      <button type="button" disabled={pending || !!problem} onClick={save} className={btn("primary", "h-11 self-start px-5")}>
        {pending ? "Saving…" : "Save changes"}
      </button>
    </Card>
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 p-3">
      <dt>{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  )
}
