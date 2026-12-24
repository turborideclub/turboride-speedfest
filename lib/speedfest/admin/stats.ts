import "server-only"
import { pool } from "@/lib/db"
import { CARS, CITIES } from "../catalog"
import { getConfig, quote } from "../config"

export type DashboardData = {
  drivers: number
  entries: number
  totalEntries: number
  collected: number
  refunds: number
  balanceToCome: number
  preRegPerCar: number
  secondPerCar: number
  eventDayPerCar: number
  entriesPerCar: number
  entriesPerCity: number
  days: { date: string; n: number }[]
  cities: { id: string; name: string; filled: number; drivers: number; collected: number }[]
  cars: { id: string; name: string; filled: number; fullest: { name: string; n: number } | null; soldOutIn: string[] }[]
  activity: { kind: "prereg" | "gift" | "refund" | "manual" | "added"; id: string; name: string; city: string; recipient: string | null; cars: number; carIds: string[]; amount: number; at: string }[]
}

const IST = "Asia/Kolkata"

/** "2026-12-17" in India time. */
function istDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit" }).format(d)
}

export async function getDashboard(): Promise<DashboardData> {
  const cfg = await getConfig()
  const [totals, perCityCar, perCity, daily, activity, refunds] = await Promise.all([
    pool.query<{ drivers: number; entries: number; collected: number; balance: number }>(
      `SELECT
         (SELECT count(*)::int FROM sf_registrations WHERE status = 'paid') AS drivers,
         (SELECT count(*)::int FROM sf_entries WHERE status IN ('prereg_paid', 'confirmed')) AS entries,
         (SELECT coalesce(sum(p.amount_paid), 0)::int FROM sf_payments p
            JOIN sf_registrations r ON r.id = p.registration_id
           WHERE p.status = 'paid' AND r.status = 'paid') AS collected,
         (SELECT coalesce(sum(CASE WHEN balance_paid_at IS NULL THEN balance_amount ELSE 0 END
                            + CASE WHEN event_day_paid_at IS NULL THEN event_day_amount ELSE 0 END), 0)::int
            FROM sf_registrations WHERE status = 'paid') AS balance`,
    ),
    pool.query<{ city_slug: string; car_slug: string; n: number }>(
      `SELECT city_slug, car_slug, count(*)::int AS n FROM sf_entries
        WHERE status IN ('prereg_paid', 'confirmed') GROUP BY city_slug, car_slug`,
    ),
    pool.query<{ city_slug: string; drivers: number; collected: number }>(
      `SELECT r.city_slug, count(DISTINCT r.id)::int AS drivers,
              coalesce(sum(p.amount_paid), 0)::int AS collected
         FROM sf_registrations r LEFT JOIN sf_payments p ON p.registration_id = r.id AND p.status = 'paid'
        WHERE r.status = 'paid' GROUP BY r.city_slug`,
    ),
    pool.query<{ d: string; n: number }>(
      `SELECT to_char((paid_at AT TIME ZONE '${IST}')::date, 'YYYY-MM-DD') AS d, count(*)::int AS n
         FROM sf_registrations
        WHERE paid_at IS NOT NULL AND status IN ('paid', 'refunded') AND paid_at > now() - interval '15 days'
        GROUP BY 1`,
    ),
    pool.query<{
      kind: string
      id: string
      name: string
      city: string
      recipient: string | null
      cars: number
      car_ids: string[]
      amount: number
      at: Date
    }>(
      `(SELECT CASE WHEN r.added_by_admin THEN 'manual' WHEN r.is_gift THEN 'gift' ELSE 'prereg' END AS kind,
               r.id, r.buyer_name AS name, r.city_slug AS city, r.recipient_name AS recipient, r.car_count AS cars,
               '{}'::text[] AS car_ids, r.prereg_amount AS amount, r.paid_at AS at
          FROM sf_registrations r WHERE r.paid_at IS NOT NULL AND r.status IN ('paid', 'refunded')
         ORDER BY r.paid_at DESC LIMIT 12)
       UNION ALL
       (SELECT 'refund', r.id, r.buyer_name, r.city_slug, NULL, r.car_count, '{}'::text[], coalesce(r.refund_amount, 0), r.refunded_at
          FROM sf_registrations r WHERE r.refunded_at IS NOT NULL
         ORDER BY r.refunded_at DESC LIMIT 12)
       UNION ALL
       (SELECT 'added', r.id, r.buyer_name, e.city_slug, NULL, count(*)::int, array_agg(e.car_slug), count(*)::int * r.prereg_per_car, max(e.created_at)
          FROM sf_entries e JOIN sf_registrations r ON r.id = e.registration_id
         WHERE e.added_later AND e.status IN ('prereg_paid', 'confirmed')
         GROUP BY r.id, r.buyer_name, e.city_slug, r.prereg_per_car, date_trunc('minute', e.created_at)
         ORDER BY max(e.created_at) DESC LIMIT 12)
       ORDER BY at DESC LIMIT 12`,
    ),
    pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM sf_registrations WHERE status = 'refunded'`),
  ])

  const t = totals.rows[0]
  const entriesPerCity = cfg.entriesPerCar * CARS.length
  const n = (city: string, car: string) => perCityCar.rows.find((r) => r.city_slug === city && r.car_slug === car)?.n ?? 0

  const today = new Date()
  const days: { date: string; n: number }[] = []
  for (let i = 13; i >= 0; i--) {
    const d = istDate(new Date(today.getTime() - i * 86_400_000))
    days.push({ date: d, n: daily.rows.find((r) => r.d === d)?.n ?? 0 })
  }

  const cities = CITIES.map((c) => {
    const row = perCity.rows.find((r) => r.city_slug === c.id)
    const filled = CARS.reduce((a, car) => a + n(c.id, car.id), 0)
    return { id: c.id, name: c.name, filled, drivers: row?.drivers ?? 0, collected: row?.collected ?? 0 }
  })
    .map((c, i) => ({ ...c, i }))
    .sort((a, b) => b.filled - a.filled || a.i - b.i)
    .map(({ i: _i, ...c }) => c)

  const cars = CARS.map((car) => {
    const per = CITIES.map((c) => ({ name: c.name, n: n(c.id, car.id) }))
    const best = per.reduce<{ name: string; n: number } | null>((a, b) => (b.n > (a?.n ?? 0) ? b : a), null)
    return {
      id: car.id,
      name: car.name,
      filled: per.reduce((a, b) => a + b.n, 0),
      fullest: best,
      soldOutIn: per.filter((p) => p.n >= cfg.entriesPerCar).map((p) => p.name),
    }
  })

  const one = quote(1, cfg)
  return {
    drivers: t?.drivers ?? 0,
    entries: t?.entries ?? 0,
    totalEntries: entriesPerCity * CITIES.length,
    collected: t?.collected ?? 0,
    refunds: refunds.rows[0]?.n ?? 0,
    balanceToCome: t?.balance ?? 0,
    preRegPerCar: cfg.preRegPerCar,
    secondPerCar: one.second,
    eventDayPerCar: one.eventDay,
    entriesPerCar: cfg.entriesPerCar,
    entriesPerCity,
    days,
    cities,
    cars,
    activity: activity.rows.map((a) => ({
      kind: a.kind as DashboardData["activity"][number]["kind"],
      id: a.id,
      name: a.name,
      city: CITIES.find((c) => c.id === a.city)?.name ?? a.city,
      recipient: a.recipient,
      cars: a.cars,
      carIds: a.car_ids ?? [],
      amount: a.amount,
      at: new Date(a.at).toISOString(),
    })),
  }
}

export type ContactMessage = {
  id: number
  name: string
  email: string | null
  /** Only on messages sent before the form asked for an email. */
  mobile: string | null
  subject: string | null
  message: string
  createdAt: string
  read: boolean
}

export async function listMessages(): Promise<{ rows: ContactMessage[]; unread: number }> {
  const res = await pool.query<{
    id: string
    name: string
    email: string | null
    mobile: string | null
    subject: string | null
    message: string
    created_at: Date
    read_at: Date | null
  }>(
    `SELECT id, name, email, mobile, subject, message, created_at, read_at FROM sf_contact_messages ORDER BY created_at DESC LIMIT 300`,
  )
  const rows = res.rows.map((r) => ({
    id: Number(r.id),
    name: r.name,
    email: r.email,
    mobile: r.mobile,
    subject: r.subject,
    message: r.message,
    createdAt: new Date(r.created_at).toISOString(),
    read: !!r.read_at,
  }))
  return { rows, unread: rows.filter((r) => !r.read).length }
}

export async function unreadMessages(): Promise<number> {
  try {
    const res = await pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM sf_contact_messages WHERE read_at IS NULL`)
    return res.rows[0]?.n ?? 0
  } catch {
    return 0
  }
}

/** Yesterday's numbers (India time), for the daily summary email. */
export async function dailySummary(): Promise<{ date: string; newBookings: number; newEntries: number; collected: number; refunds: number; refunded: number }> {
  const res = await pool.query<{ bookings: number; entries: number; collected: number; refunds: number; refunded: number; d: string }>(
    `WITH bounds AS (
       SELECT ((now() AT TIME ZONE '${IST}')::date - 1) AS d
     )
     SELECT to_char(b.d, 'YYYY-MM-DD') AS d,
       (SELECT count(*)::int FROM sf_registrations r WHERE (r.paid_at AT TIME ZONE '${IST}')::date = b.d) AS bookings,
       (SELECT count(*)::int FROM sf_entries e JOIN sf_registrations r ON r.id = e.registration_id
         WHERE (r.paid_at AT TIME ZONE '${IST}')::date = b.d) AS entries,
       (SELECT coalesce(sum(p.amount_paid), 0)::int FROM sf_payments p WHERE p.status = 'paid' AND (p.paid_at AT TIME ZONE '${IST}')::date = b.d) AS collected,
       (SELECT count(*)::int FROM sf_registrations r WHERE (r.refunded_at AT TIME ZONE '${IST}')::date = b.d) AS refunds,
       (SELECT coalesce(sum(r.refund_amount), 0)::int FROM sf_registrations r WHERE (r.refunded_at AT TIME ZONE '${IST}')::date = b.d) AS refunded
     FROM bounds b`,
  )
  const r = res.rows[0]
  return {
    date: r?.d ?? "",
    newBookings: r?.bookings ?? 0,
    newEntries: r?.entries ?? 0,
    collected: r?.collected ?? 0,
    refunds: r?.refunds ?? 0,
    refunded: r?.refunded ?? 0,
  }
}
