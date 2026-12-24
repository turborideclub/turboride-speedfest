import { NextResponse, type NextRequest } from "next/server"
import { getAdmin } from "@/lib/speedfest/admin/auth"
import { STATUS_LABEL, exportBookings, type BookingStatus } from "@/lib/speedfest/admin/bookings"
import { carNames } from "@/lib/speedfest/catalog"

export const dynamic = "force-dynamic"

/** Spreadsheet-safe CSV cell: quoted, and formula-looking text defused. */
function cell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

const istFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
})

export async function GET(req: NextRequest) {
  if (!(await getAdmin())) return NextResponse.json({ ok: false }, { status: 401 })
  const sp = req.nextUrl.searchParams
  const status = sp.get("status") ?? ""
  const rows = await exportBookings({
    q: (sp.get("q") ?? "").slice(0, 100),
    city: sp.get("city") ?? "",
    car: sp.get("car") ?? "",
    status: (status in STATUS_LABEL ? status : "") as BookingStatus | "",
    added: sp.get("added") === "with" ? "with" : "",
  })
  const header = ["Booking", "Booked on (IST)", "Driver", "Email", "Mobile", "City", "Cars", "Car count", "Booked for", "Paid (Rs)", "Total (Rs)", "Due on event day (Rs)", "Status", "Game codes", "Added by hand"]
  const lines = [header.map(cell).join(",")]
  for (const r of rows) {
    lines.push(
      [
        r.id,
        istFmt.format(new Date(r.bookedOn)),
        r.buyerName,
        r.buyerEmail,
        r.buyerPhone,
        r.cityName,
        carNames(r.carIds),
        r.carIds.length,
        r.isGift ? `Gift for ${r.recipientName ?? ""}` : "Self",
        r.paid,
        r.total,
        r.eventDayDue,
        STATUS_LABEL[r.status],
        r.gameCodes.join(" "),
        r.addedByAdmin ? "Yes" : "",
      ]
        .map(cell)
        .join(","),
    )
  }
  const stamp = new Date().toISOString().slice(0, 10)
  return new NextResponse(`﻿${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="speedfest-bookings-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  })
}
