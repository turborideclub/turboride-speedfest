import { ArrowRight, Gift, Plus, RotateCcw, UserPlus, UserRoundCog } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Card, PageHeader, Pill } from "@/components/admin/ui"
import { requireAdmin } from "@/lib/speedfest/admin/auth"
import { fmtDateTime, fmtShortDay } from "@/lib/speedfest/admin/format"
import { getDashboard } from "@/lib/speedfest/admin/stats"
import { CITIES, carNames, inr } from "@/lib/speedfest/catalog"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Dashboard" }

const num = new Intl.NumberFormat("en-IN")

export default async function DashboardPage() {
  await requireAdmin("/admin")
  const d = await getDashboard()
  const leader = d.cities[0]
  const hasLeader = leader && leader.filled > 0
  const chartMax = Math.max(1, ...d.days.map((x) => x.n))
  const last14 = d.days.reduce((a, x) => a + x.n, 0)

  return (
    <>
      <PageHeader title="Dashboard" lead="Platform overview and recent activity." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Drivers pre-registered" value={num.format(d.drivers)}>
          They hold {num.format(d.entries)} of {num.format(d.totalEntries)} car entries across {CITIES.length} cities.
          <KpiLink href="/admin/bookings">View bookings</KpiLink>
        </Kpi>
        <Kpi label="Collected so far" value={inr(d.collected)}>
          Pre-registrations ({inr(d.preRegPerCar)} per car entry), second payments and event-day balances
          {d.refunds ? `, after ${d.refunds} refund${d.refunds === 1 ? "" : "s"}` : ""}.
        </Kpi>
        <Kpi label="Balance still to come" value={inr(d.balanceToCome)}>
          {inr(d.secondPerCar)} per car when a city fills and {inr(d.eventDayPerCar)} on event day.
        </Kpi>
        <Kpi label="Leading city" value={hasLeader ? leader.name : "None yet"}>
          {hasLeader
            ? `${num.format(leader.filled)} of ${num.format(d.entriesPerCity)} entries taken. ${num.format(Math.max(0, d.entriesPerCity - leader.filled))} to go.`
            : "No entries yet."}
          {hasLeader ? <KpiLink href={`/admin/bookings?city=${leader.id}`}>View {leader.name} bookings</KpiLink> : null}
        </Kpi>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card
            title="New pre-registrations"
            lead={`${num.format(last14)} in the last 14 days, ${fmtShortDay(d.days[0].date)} to ${fmtShortDay(d.days[d.days.length - 1].date)}.`}
          >
            <div className="flex h-48 items-end gap-1.5 sm:gap-2" role="list">
              {d.days.map((x, i) => (
                <div key={x.date} role="listitem" className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="sr-only">
                    {fmtShortDay(x.date)}: {x.n} pre-registrations
                  </span>
                  <span aria-hidden="true" className={cn("text-xs tabular-nums", i === d.days.length - 1 ? "font-semibold" : "text-muted-foreground")}>
                    {x.n}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn("w-full rounded-t-sm", i === d.days.length - 1 ? "bg-primary" : "bg-primary/25")}
                    style={{ height: `${Math.max(2, (x.n / chartMax) * 100)}%` }}
                  />
                  <span aria-hidden="true" className="text-xs text-muted-foreground tabular-nums">
                    {Number(x.date.slice(8))}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card
            title="City race"
            lead={`The first city to fill all ${num.format(d.entriesPerCity)} entries (${d.entriesPerCar} for each of the ${d.cars.length} cars) hosts Speedfest first.`}
          >
            <div className="-mx-2 overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="px-2 py-2 font-medium">
                      <span className="sr-only">Position</span>
                    </th>
                    <th className="px-2 py-2 font-medium">City</th>
                    <th className="px-2 py-2 font-medium">Entries filled</th>
                    <th className="px-2 py-2 text-right font-medium">Drivers</th>
                    <th className="px-2 py-2 text-right font-medium">Entries left</th>
                    <th className="px-2 py-2 text-right font-medium">Collected</th>
                  </tr>
                </thead>
                <tbody>
                  {d.cities.map((c, i) => (
                    <tr key={c.id} className="border-b last:border-0">
                      <td className="px-2 py-2.5 text-muted-foreground">P{i + 1}</td>
                      <td className="px-2 py-2.5">
                        <Link href={`/admin/bookings?city=${c.id}`} className="font-semibold hover:text-primary">
                          {c.name}
                        </Link>
                        {i === 0 && c.filled > 0 ? <span className="ml-2"><Pill tone="accent">Leading</Pill></span> : null}
                      </td>
                      <td className="px-2 py-2.5">
                        <Meter value={c.filled} max={d.entriesPerCity} />
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums">{num.format(c.drivers)}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums">{num.format(Math.max(0, d.entriesPerCity - c.filled))}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums">{inr(c.collected)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Car entries" lead={`Every car has ${d.entriesPerCar} entries in each city. Drivers pick 1 to ${d.cars.length} cars.`}>
            <div className="-mx-2 overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="px-2 py-2 font-medium">Car</th>
                    <th className="px-2 py-2 font-medium">Entries filled, all cities</th>
                    <th className="px-2 py-2 font-medium">Fullest city</th>
                    <th className="px-2 py-2 text-right font-medium">Sold out in</th>
                  </tr>
                </thead>
                <tbody>
                  {d.cars.map((c) => (
                    <tr key={c.id} className="border-b last:border-0">
                      <td className="px-2 py-2.5">
                        <Link href={`/admin/bookings?car=${c.id}`} className="font-semibold hover:text-primary">
                          {c.name}
                        </Link>
                      </td>
                      <td className="px-2 py-2.5">
                        <Meter value={c.filled} max={d.entriesPerCar * CITIES.length} />
                      </td>
                      <td className="px-2 py-2.5">{c.fullest ? `${c.fullest.name} (${c.fullest.n} / ${d.entriesPerCar})` : "None yet"}</td>
                      <td className="px-2 py-2.5 text-right">{c.soldOutIn.length ? c.soldOutIn.join(", ") : "No city yet"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <Card title="Recent activity" lead="Latest sign-ups, added cars and refunds." className="h-fit">
          {d.activity.length ? (
            <ul className="flex flex-col divide-y">
              {d.activity.map((a) => (
                <li key={`${a.kind}-${a.id}-${a.at}`} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                  <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-muted">
                    <ActivityIcon kind={a.kind} />
                  </span>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <p className="leading-snug font-medium">{activityTitle(a)}</p>
                    <p className="text-sm text-muted-foreground">
                      {a.kind === "added" ? carNames(a.carIds) : `${a.cars} car${a.cars === 1 ? "" : "s"}`} · {inr(a.amount)}{" "}
                      {a.kind === "refund" ? "refunded" : "paid"} ·{" "}
                      <Link href={`/admin/bookings?q=${encodeURIComponent(a.id)}`} className="hover:text-primary">
                        {a.id}
                      </Link>
                    </p>
                    <p className="text-sm text-muted-foreground">{fmtDateTime(a.at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No activity yet. Paid pre-registrations show here.</p>
          )}
        </Card>
      </div>
    </>
  )
}

function Kpi({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-5">
      <p className="text-sm font-semibold">{label}</p>
      <p className="font-display text-4xl leading-none font-extrabold uppercase italic tabular-nums">{value}</p>
      <div className="flex flex-col gap-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </div>
  )
}

function KpiLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-1.5 font-semibold text-primary hover:underline">
      {children}
      <ArrowRight className="size-4" aria-hidden="true" />
    </Link>
  )
}

function Meter({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div className="flex items-center gap-3">
      <div className="h-1.5 w-28 shrink-0 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <span className="tabular-nums whitespace-nowrap">
        {num.format(value)} / {num.format(max)}
      </span>
    </div>
  )
}

type Activity = Awaited<ReturnType<typeof getDashboard>>["activity"][number]

function activityTitle(a: Activity): string {
  switch (a.kind) {
    case "gift":
      return `${a.name} gifted a ${a.city} drive to ${a.recipient ?? "someone"}`
    case "refund":
      return `${a.name} was refunded in ${a.city}`
    case "manual":
      return `${a.name} was added by hand in ${a.city}`
    case "added":
      return `${a.name} added ${a.cars} car${a.cars === 1 ? "" : "s"} in ${a.city}`
    default:
      return `${a.name} pre-registered in ${a.city}`
  }
}

function ActivityIcon({ kind }: { kind: Activity["kind"] }) {
  const cls = "size-4"
  if (kind === "gift") return <Gift className={cls} />
  if (kind === "refund") return <RotateCcw className={cls} />
  if (kind === "manual") return <UserRoundCog className={cls} />
  if (kind === "added") return <Plus className={cls} />
  return <UserPlus className={cls} />
}
