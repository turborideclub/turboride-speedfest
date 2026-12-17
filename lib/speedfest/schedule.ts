/** Event-day maths. Pure, safe to import on the client. */

export type WorkingDay = {
  /** "HH:MM", 24-hour */
  dayStart: string
  dayEnd: string
  lunchStart: string
  lunchEnd: string
  sessionMinutes: number
}

export const DEFAULT_WORKING_DAY: WorkingDay = {
  dayStart: "09:00",
  dayEnd: "18:00",
  lunchStart: "13:00",
  lunchEnd: "14:00",
  sessionMinutes: 30,
}

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/

export function toMinutes(t: string): number | null {
  const m = TIME_RE.exec(t)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

export function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  const suffix = h >= 12 ? "pm" : "am"
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`
}

/** Checks a working day. Returns an error message, or null when it is fine. */
export function validateWorkingDay(d: WorkingDay): string | null {
  const start = toMinutes(d.dayStart)
  const end = toMinutes(d.dayEnd)
  const ls = toMinutes(d.lunchStart)
  const le = toMinutes(d.lunchEnd)
  if (start === null || end === null || ls === null || le === null) return "Enter every time as HH:MM."
  if (end <= start) return "The day must end after it starts."
  if (le < ls) return "The lunch break must end after it starts."
  if (ls < start || le > end) return "The lunch break must fall inside the working day."
  if (!Number.isInteger(d.sessionMinutes) || d.sessionMinutes < 10 || d.sessionMinutes > 240) {
    return "Session length must be 10 to 240 minutes."
  }
  if (sessionsFor(d).length === 0) return "No session fits in this working day."
  return null
}

/** Sessions in one event day: back to back from the start, skipping the lunch break. */
export function sessionsFor(d: WorkingDay): { start: number; end: number; label: string }[] {
  const start = toMinutes(d.dayStart)
  const end = toMinutes(d.dayEnd)
  const ls = toMinutes(d.lunchStart)
  const le = toMinutes(d.lunchEnd)
  const len = d.sessionMinutes
  if (start === null || end === null || ls === null || le === null || !(len > 0)) return []
  const out: { start: number; end: number; label: string }[] = []
  let t = start
  while (t + len <= end && out.length < 200) {
    if (ls < le && t < le && t + len > ls) {
      t = le
      continue
    }
    out.push({ start: t, end: t + len, label: `${formatTime(t)} to ${formatTime(t + len)}` })
    t += len
  }
  return out
}

export function normaliseWorkingDay(v: unknown): WorkingDay {
  const o = (v && typeof v === "object" ? v : {}) as Partial<WorkingDay>
  const d: WorkingDay = {
    dayStart: typeof o.dayStart === "string" ? o.dayStart : DEFAULT_WORKING_DAY.dayStart,
    dayEnd: typeof o.dayEnd === "string" ? o.dayEnd : DEFAULT_WORKING_DAY.dayEnd,
    lunchStart: typeof o.lunchStart === "string" ? o.lunchStart : DEFAULT_WORKING_DAY.lunchStart,
    lunchEnd: typeof o.lunchEnd === "string" ? o.lunchEnd : DEFAULT_WORKING_DAY.lunchEnd,
    sessionMinutes: typeof o.sessionMinutes === "number" ? o.sessionMinutes : DEFAULT_WORKING_DAY.sessionMinutes,
  }
  return validateWorkingDay(d) ? { ...DEFAULT_WORKING_DAY } : d
}
