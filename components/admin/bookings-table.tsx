"use client"

import { useState } from "react"
import { btn } from "@/components/ui/btn"
import type { BookingRow, BookingStatus } from "@/lib/speedfest/admin/bookings"
import { fmtDateTime, shortCars } from "@/lib/speedfest/admin/format"
import { inr } from "@/lib/speedfest/catalog"
import { BookingDialog } from "./booking-dialog"
import { Pill, StatusBadge } from "./ui"

export function BookingsTable({ rows, statusLabels }: { rows: BookingRow[]; statusLabels: Record<BookingStatus, string> }) {
  const [openId, setOpenId] = useState<string | null>(null)
  return (
    <>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[960px] text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="px-4 py-3 font-medium">Booking</th>
              <th className="px-4 py-3 font-medium">Driver</th>
              <th className="px-4 py-3 font-medium">City</th>
              <th className="px-4 py-3 font-medium">Cars</th>
              <th className="px-4 py-3 font-medium">Booked for</th>
              <th className="px-4 py-3 text-right font-medium">Paid</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Booked on</th>
              <th className="px-4 py-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((r) => (
                <tr key={r.id} className="border-b last:border-0">
                  <td className="px-4 py-3 font-medium whitespace-nowrap">{r.id}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{r.buyerName}</p>
                    <p className="text-muted-foreground">{r.buyerEmail}</p>
                  </td>
                  <td className="px-4 py-3">{r.cityName}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">
                      {r.carIds.length} car{r.carIds.length === 1 ? "" : "s"}
                    </p>
                    <p className="text-muted-foreground">{shortCars(r.carIds)}</p>
                  </td>
                  <td className="px-4 py-3">{r.isGift ? <Pill tone="accent">Gift</Pill> : r.addedByAdmin ? "Self, added by hand" : "Self"}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{inr(r.paid)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} label={statusLabels[r.status]} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{fmtDateTime(r.bookedOn)}</td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => setOpenId(r.id)} className={btn("outline", "h-9 px-3")}>
                      View<span className="sr-only"> booking {r.id}, {r.buyerName}</span>
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-muted-foreground">
                  No bookings match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <BookingDialog id={openId} onClose={() => setOpenId(null)} statusLabels={statusLabels} />
    </>
  )
}
