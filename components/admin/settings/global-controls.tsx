"use client"

import { useState, useTransition } from "react"
import { saveGlobalAction } from "@/app/admin/actions"
import { btn, INPUT, LABEL } from "@/components/ui/btn"
import type { CityControl, GlobalControlsInput } from "@/lib/speedfest/admin/settings"
import { COMBO_NAME, couponCode } from "@/lib/speedfest/bonuses"
import { inr } from "@/lib/speedfest/catalog"
import { COMBO_PACKAGES, quote, type Quote } from "@/lib/speedfest/pricing"
import { CHECKBOX, Card, Notice, Pill, Switch } from "../ui"

type Opt = { id: string; name: string }
type NumKey = "entriesPerCar" | "bufferPerCar" | "paidSeatsPerCar" | "daysToFill" | "pricePerCar" | "discountPercent" | "preRegPerCar" | "secondPercent" | "comboDiscountPercent"

export function GlobalControls({ initial, cities, cars }: { initial: GlobalControlsInput; cities: Opt[]; cars: Opt[] }) {
  const [v, setV] = useState(initial)
  const [nums, setNums] = useState<Record<NumKey, string>>(() => ({
    entriesPerCar: String(initial.entriesPerCar),
    bufferPerCar: String(initial.bufferPerCar),
    paidSeatsPerCar: String(initial.paidSeatsPerCar),
    daysToFill: String(initial.daysToFill),
    pricePerCar: String(initial.pricePerCar),
    discountPercent: String(initial.discountPercent),
    preRegPerCar: String(initial.preRegPerCar),
    secondPercent: String(initial.secondPercent),
    comboDiscountPercent: String(initial.comboDiscountPercent),
  }))
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null)
  const [pending, start] = useTransition()

  const n = (k: NumKey) => Number(nums[k]) || 0
  const city = (id: string): CityControl => v.cities.find((c) => c.id === id) ?? { id, preregOpen: true, secondOpen: true, pausedCars: [] }
  const setCity = (id: string, patch: Partial<CityControl>) =>
    setV({ ...v, cities: [...v.cities.filter((c) => c.id !== id), { ...city(id), ...patch }] })
  const setAll = (patch: Partial<CityControl>) => setV({ ...v, cities: cities.map((c) => ({ ...city(c.id), ...patch })) })

  const price = {
    pricePerCar: n("pricePerCar"),
    discountPercent: n("discountPercent"),
    preRegPerCar: n("preRegPerCar"),
    secondPercent: n("secondPercent"),
    comboDiscountPercent: n("comboDiscountPercent"),
  }
  const one = quote(1, price)
  const plan = (q: Quote) => `${inr(q.total)}: ${inr(q.preReg)} today, ${inr(q.second)} when the city fills, ${inr(q.eventDay)} on event day`

  const save = () =>
    start(async () => {
      setMsg(null)
      const r = await saveGlobalAction({
        ...v,
        entriesPerCar: n("entriesPerCar"),
        bufferPerCar: n("bufferPerCar"),
        paidSeatsPerCar: n("paidSeatsPerCar"),
        daysToFill: n("daysToFill"),
        pricePerCar: n("pricePerCar"),
        discountPercent: n("discountPercent"),
        preRegPerCar: n("preRegPerCar"),
        secondPercent: n("secondPercent"),
        comboDiscountPercent: n("comboDiscountPercent"),
      }).catch(() => ({ ok: false as const, error: "Something went wrong. Please try again." }))
      setMsg(r.ok ? { tone: "ok", text: r.message } : { tone: "error", text: r.error })
    })

  const numField = ({ k, label, hint, suffix }: { k: NumKey; label: string; hint?: string; suffix?: string }) => (
    <div className="flex flex-col gap-2">
      <label htmlFor={`gc-${k}`} className={LABEL}>
        {label}
        {suffix ? <span className="text-muted-foreground">({suffix})</span> : null}
      </label>
      <input
        id={`gc-${k}`}
        inputMode="numeric"
        value={nums[k]}
        onChange={(e) => setNums({ ...nums, [k]: e.target.value.replace(/[^\d]/g, "").slice(0, 8) })}
        className={INPUT}
      />
      {hint ? <p className="text-sm leading-relaxed text-muted-foreground">{hint}</p> : null}
    </div>
  )

  return (
    <Card title="Global controls" lead="What is open on the site, city by city, how many entries and paid seats each car has and what a car costs.">
      <div className="flex flex-col gap-3">
        <h3 className="font-semibold">What is open</h3>
        <Toggle
          label="Pause all bookings"
          hint="The master switch. Stops new pre-registrations in every city, for every car."
          checked={v.bookingsPaused}
          onChange={(x) => setV({ ...v, bookingsPaused: x })}
          danger
        />
        <Toggle label="Gifting" hint="Buyers can pre-register a drive for someone else." checked={v.giftingEnabled} onChange={(x) => setV({ ...v, giftingEnabled: x })} />
        <Toggle
          label="Sign-up alerts"
          hint="Visitors see a small alert when someone picks a car. Only real sign-ups from the last 7 days are shown, with the first name only."
          checked={v.spotAlertsEnabled}
          onChange={(x) => setV({ ...v, spotAlertsEnabled: x })}
        />
      </div>

      <div className="flex flex-col gap-3 border-t pt-5">
        <h3 className="font-semibold">Open or paused, by city</h3>
        <p className="text-sm text-muted-foreground">Untick a car to pause its pre-registration in that city. Second payments are paused for a whole city.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <BulkRow label="Pre-registration, city by city" onOpen={() => setAll({ preregOpen: true })} onPause={() => setAll({ preregOpen: false })} />
          <BulkRow label="Second payments, city by city" onOpen={() => setAll({ secondOpen: true })} onPause={() => setAll({ secondOpen: false })} />
        </div>
        <div className="flex flex-col gap-3">
          {cities.map((c) => {
            const s = city(c.id)
            return (
              <div key={c.id} className="flex flex-col gap-3 rounded-lg border p-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2 font-semibold">
                    {c.name}
                    <Pill tone={s.preregOpen ? "muted" : "primary"}>{s.preregOpen ? "Open" : "Paused"}</Pill>
                  </p>
                  <button type="button" onClick={() => setCity(c.id, { preregOpen: !s.preregOpen })} className={btn("outline", "h-8 px-3")}>
                    {s.preregOpen ? "Pause city" : "Open city"}
                    <span className="sr-only">: {c.name}</span>
                  </button>
                </div>
                <fieldset disabled={!s.preregOpen} className="flex flex-col gap-2 disabled:opacity-50">
                  <legend className="mb-2 text-sm text-muted-foreground">Cars open for pre-registration in {c.name}</legend>
                  <div className="flex flex-wrap gap-x-5 gap-y-2">
                    {cars.map((car) => (
                      <label key={car.id} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          className={CHECKBOX}
                          checked={!s.pausedCars.includes(car.id)}
                          onChange={(e) =>
                            setCity(c.id, {
                              pausedCars: e.target.checked ? s.pausedCars.filter((x) => x !== car.id) : [...s.pausedCars, car.id],
                            })
                          }
                        />
                        {car.name}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="flex items-center justify-between gap-3 border-t pt-3">
                  <p className="flex items-center gap-2">
                    Second payments <Pill tone={s.secondOpen ? "muted" : "primary"}>{s.secondOpen ? "Open" : "Paused"}</Pill>
                  </p>
                  <Switch checked={s.secondOpen} onChange={(x) => setCity(c.id, { secondOpen: x })} label={`Second payments in ${c.name}`} />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="flex flex-col gap-4 border-t pt-5">
        <h3 className="font-semibold">Entries and paid seats</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {numField({ k: "entriesPerCar", label: "Entries per car, in each city", hint: `${cars.length} cars, so a city hosts Speedfest once it fills ${n("entriesPerCar") * cars.length} entries.` })}
          {numField({ k: "bufferPerCar", label: "Buffer entries per car", hint: "Extra entries a sold-out car still accepts, to cover refunds." })}
          {numField({ k: "paidSeatsPerCar", label: "Paid seats per car, in each city", hint: `The most drivers who can confirm a car with the second payment. ${cars.length} cars, so a city has ${n("paidSeatsPerCar") * cars.length} paid seats.` })}
          {numField({ k: "daysToFill", label: "Days to fill a city", hint: "Drivers get a full refund if their city is not full by then." })}
        </div>
      </div>

      <div className="flex flex-col gap-4 border-t pt-5">
        <h3 className="font-semibold">Pricing per car, including GST</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {numField({ k: "pricePerCar", label: "Price per car", suffix: "₹" })}
          {numField({ k: "discountPercent", label: "Early Bird Discount", suffix: "%" })}
        </div>
        <h3 className="font-semibold">Payment plan</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {numField({ k: "preRegPerCar", label: "First payment, per car", suffix: "₹", hint: "Paid today, to pre-register." })}
          {numField({ k: "secondPercent", label: "Second payment", suffix: "%", hint: "Percent of the total price, due when the city fills." })}
        </div>
        <p className="text-sm text-muted-foreground">
          Balance payment: {inr(one.eventDay)} per car. This is what is left of the price, due on event day.
        </p>
        <h3 className="font-semibold">All {cars.length} cars</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {numField({
            k: "comboDiscountPercent",
            label: COMBO_NAME,
            suffix: "%",
            hint: n("comboDiscountPercent") > 0 ? `Extra discount with the coupon ${couponCode(n("comboDiscountPercent"))}, while the 20-minute offer runs.` : "Set to 0, so the coupon is not offered.",
          })}
        </div>
        <dl className="divide-y rounded-lg border text-sm">
          <Line label={`Discount per car (${n("discountPercent")}%)`} value={`- ${inr(one.discountPerCar)}`} />
          <Line label="Price per car after the discount" value={inr(one.total)} />
          <Line label="A driver with 1 car" value={plan(one)} />
          {COMBO_PACKAGES.map((p) => (
            <Line key={p.laps} label={`All ${cars.length} cars, ${p.laps} laps each, with the coupon`} value={plan(quote(cars.length, price, { laps: p.laps, combo: true }))} />
          ))}
        </dl>
        <p className="text-sm text-muted-foreground">New prices apply to new bookings. Existing bookings keep the price they were booked at.</p>
      </div>

      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
      <button type="button" disabled={pending} onClick={save} className={btn("primary", "h-11 self-start px-5")}>
        {pending ? "Saving…" : "Save changes"}
      </button>
    </Card>
  )
}

function Toggle({ label, hint, checked, onChange, danger }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void; danger?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-0.5">
        <p className="font-medium">
          {label}
          {danger && checked ? <span className="ml-2 text-sm font-semibold text-primary">On: nobody can pre-register</span> : null}
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">{hint}</p>
      </div>
      <Switch checked={checked} onChange={onChange} label={label} />
    </div>
  )
}

function BulkRow({ label, onOpen, onPause }: { label: string; onOpen: () => void; onPause: () => void }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-muted/60 p-3">
      <p className="text-sm font-medium">{label}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onOpen} className={btn("outline", "h-8 px-3")}>
          Open every city
        </button>
        <button type="button" onClick={onPause} className={btn("outline", "h-8 px-3")}>
          Pause every city
        </button>
      </div>
    </div>
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 p-3">
      <dt>{label}</dt>
      <dd className="text-right font-semibold tabular-nums">{value}</dd>
    </div>
  )
}
