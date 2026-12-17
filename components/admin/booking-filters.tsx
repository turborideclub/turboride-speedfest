"use client"

import { Download, Search } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { btn, INPUT, LABEL } from "@/components/ui/btn"
import { SELECT } from "./ui"

type Opt = { id: string; name: string }
type Values = { q: string; city: string; car: string; status: string; added: string }

export function BookingFilters({
  initial,
  cities,
  cars,
  statuses,
  exportHref,
}: {
  initial: Values
  cities: Opt[]
  cars: Opt[]
  statuses: Opt[]
  exportHref: string
}) {
  const router = useRouter()
  const [v, setV] = useState<Values>(initial)
  const [pending, start] = useTransition()

  const go = (next: Values) => {
    const q = new URLSearchParams(Object.entries(next).filter(([, val]) => val) as [string, string][])
    start(() => router.push(`/admin/bookings${q.size ? `?${q}` : ""}`))
  }
  const set = (key: keyof Values) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    const next = { ...v, [key]: e.target.value }
    setV(next)
    go(next)
  }

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        go(v)
      }}
      className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4"
      aria-busy={pending}
    >
      <div className="flex flex-col gap-2 sm:col-span-2">
        <label htmlFor="f-q" className={LABEL}>
          Search
        </label>
        <div className="flex gap-2">
          <input
            id="f-q"
            type="search"
            value={v.q}
            onChange={(e) => setV({ ...v, q: e.target.value })}
            placeholder="Name, email, mobile, booking ID or game code"
            className={INPUT}
          />
          <button type="submit" className={btn("outline", "h-11 px-3")} aria-label="Search">
            <Search />
          </button>
        </div>
      </div>
      <Select id="f-city" label="City" value={v.city} onChange={set("city")} all="All cities" options={cities} />
      <Select id="f-car" label="Car" value={v.car} onChange={set("car")} all="All cars" options={cars} />
      <Select id="f-status" label="Status" value={v.status} onChange={set("status")} all="All paid and refunded" options={statuses} />
      <Select
        id="f-added"
        label="Added cars"
        value={v.added}
        onChange={set("added")}
        all="All bookings"
        options={[{ id: "with", name: "With added cars" }]}
      />
      <div className="flex items-end sm:col-span-2 lg:col-span-1">
        <a href={exportHref} className={btn("outline", "h-11 w-full px-4")} download>
          <Download />
          Export CSV
        </a>
      </div>
    </form>
  )
}

function Select({
  id,
  label,
  value,
  onChange,
  all,
  options,
}: {
  id: string
  label: string
  value: string
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void
  all: string
  options: Opt[]
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <select id={id} value={value} onChange={onChange} className={SELECT}>
        <option value="">{all}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </div>
  )
}
