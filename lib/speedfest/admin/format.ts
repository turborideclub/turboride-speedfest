/** Display helpers for the admin. Pure, safe on the client. All times are India time. */
import { CARS } from "../catalog"

const TZ = "Asia/Kolkata"

const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: TZ,
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
})
const dateFmt = new Intl.DateTimeFormat("en-IN", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" })
const dayFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" })
const shortDayFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "numeric", month: "short" })

/** 10 Dec, 8:53 pm */
export function fmtDateTime(iso: string): string {
  const parts = dateTimeFmt.formatToParts(new Date(iso))
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ""
  return `${get("day")} ${get("month")}, ${get("hour")}:${get("minute")} ${get("dayPeriod").toLowerCase()}`
}

/** 10 Dec 2026 */
export function fmtDate(iso: string): string {
  return dateFmt.format(new Date(iso))
}

/** "2027-02-06" -> Sat, 6 Feb 2027 */
export function fmtEventDate(ymd: string): string {
  const parts = dayFmt.formatToParts(new Date(`${ymd}T00:00:00Z`))
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ""
  return `${get("weekday")}, ${get("day")} ${get("month")} ${get("year")}`
}

/** "2026-12-10" -> 10 Dec */
export function fmtShortDay(ymd: string): string {
  return shortDayFmt.format(new Date(`${ymd}T00:00:00Z`))
}

/** Porsche, Lamborghini… or "All 5 cars" */
export function shortCars(ids: string[]): string {
  if (ids.length === CARS.length && CARS.every((c) => ids.includes(c.id))) return `All ${CARS.length} cars`
  return CARS.filter((c) => ids.includes(c.id))
    .map((c) => (c.id === "mustang-gt" ? "Mustang" : c.name.split(" ")[0]))
    .join(", ")
}
