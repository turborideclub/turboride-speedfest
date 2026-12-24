import type { Metadata } from "next"
import Link from "next/link"
import { AddBookingButton } from "@/components/admin/add-booking"
import { BookingFilters } from "@/components/admin/booking-filters"
import { BookingsTable } from "@/components/admin/bookings-table"
import { PageHeader } from "@/components/admin/ui"
import { btn } from "@/components/ui/btn"
import { requireAdmin } from "@/lib/speedfest/admin/auth"
import { PAGE_SIZE, STATUS_LABEL, bookingTotals, listBookings, type BookingFilters as Filters, type BookingStatus } from "@/lib/speedfest/admin/bookings"
import { CARS, CITIES } from "@/lib/speedfest/catalog"
import { getConfig } from "@/lib/speedfest/config"

export const metadata: Metadata = { title: "Bookings" }

const num = new Intl.NumberFormat("en-IN")

function str(v: string | string[] | undefined): string {
  return typeof v === "string" ? v : ""
}

export default async function BookingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const filters: Filters = {
    q: str(sp.q).slice(0, 100),
    city: str(sp.city),
    car: str(sp.car),
    status: (str(sp.status) in STATUS_LABEL ? str(sp.status) : "") as BookingStatus | "",
    added: str(sp.added) === "with" ? "with" : "",
    page: Number.parseInt(str(sp.page) || "1", 10) || 1,
  }
  const qs = new URLSearchParams(
    Object.entries({ q: filters.q, city: filters.city, car: filters.car, status: filters.status, added: filters.added }).filter(
      ([, v]) => v,
    ) as [string, string][],
  )
  await requireAdmin(`/admin/bookings${qs.size ? `?${qs}` : ""}`)

  const [list, totals, cfg] = await Promise.all([listBookings(filters), bookingTotals(), getConfig()])
  const pageHref = (p: number) => {
    const q = new URLSearchParams(qs)
    if (p > 1) q.set("page", String(p))
    return `/admin/bookings${q.size ? `?${q}` : ""}`
  }
  const from = list.total ? (list.page - 1) * PAGE_SIZE + 1 : 0
  const to = Math.min(list.total, list.page * PAGE_SIZE)

  return (
    <>
      <PageHeader
        title="Bookings"
        lead={`${num.format(totals.drivers)} pre-registered driver${totals.drivers === 1 ? "" : "s"} holding ${num.format(totals.entries)} car entr${totals.entries === 1 ? "y" : "ies"}.${totals.addedLater ? ` ${num.format(totals.addedLater)} of those entries were added after sign-up.` : ""}`}
        action={<AddBookingButton cities={CITIES.map((c) => ({ id: c.id, name: c.name }))} cars={CARS.map((c) => ({ id: c.id, name: c.name }))} price={{
              pricePerCar: cfg.pricePerCar,
              discountPercent: cfg.discountPercent,
              preRegPerCar: cfg.preRegPerCar,
              secondPercent: cfg.secondPercent,
              comboDiscountPercent: cfg.comboDiscountPercent,
            }} />}
      />

      <BookingFilters
        key={qs.toString()}
        initial={{ q: filters.q ?? "", city: filters.city ?? "", car: filters.car ?? "", status: filters.status ?? "", added: filters.added ?? "" }}
        cities={[...CITIES].sort((a, b) => a.name.localeCompare(b.name)).map((c) => ({ id: c.id, name: c.name }))}
        cars={CARS.map((c) => ({ id: c.id, name: c.name }))}
        statuses={Object.entries(STATUS_LABEL).map(([id, name]) => ({ id, name }))}
        exportHref={`/admin/bookings/export${qs.size ? `?${qs}` : ""}`}
      />

      <BookingsTable rows={list.rows} statusLabels={STATUS_LABEL} />

      <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
        <p className="text-sm text-muted-foreground">
          {list.total ? `Showing ${num.format(from)} to ${num.format(to)} of ${num.format(list.total)}` : "No bookings match."}
        </p>
        {list.pages > 1 ? (
          <nav aria-label="Pages" className="flex items-center gap-2">
            {list.page > 1 ? (
              <Link href={pageHref(list.page - 1)} className={btn("outline", "h-9 px-3")}>
                Previous
              </Link>
            ) : (
              <span className={btn("outline", "pointer-events-none h-9 px-3 opacity-50")}>Previous</span>
            )}
            <span className="text-sm">
              Page {list.page} of {list.pages}
            </span>
            {list.page < list.pages ? (
              <Link href={pageHref(list.page + 1)} className={btn("outline", "h-9 px-3")}>
                Next
              </Link>
            ) : (
              <span className={btn("outline", "pointer-events-none h-9 px-3 opacity-50")}>Next</span>
            )}
          </nav>
        ) : null}
      </div>
    </>
  )
}
