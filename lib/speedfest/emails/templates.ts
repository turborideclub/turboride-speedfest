/**
 * The 10 automated customer emails: default copy (from the client's prototype), who gets each
 * one, and the placeholders. Pure, safe on the client (the admin editor and preview use it).
 * The admin can edit the copy; edits are stored in sf_email_templates.
 */
import { CARS, CITIES, CONTACT, DRIVE, carNames, inr } from "../catalog"
import { plural } from "../bonuses"
import { quote, type PriceConfig } from "../pricing"

export type TemplateId =
  | "signup"
  | "cars-added"
  | "gift"
  | "login-code"
  | "city-full"
  | "second-reminder"
  | "second-received"
  | "refund"
  | "event-details"
  | "event-reminder"

export type PlaceholderKey =
  | "first_name"
  | "city"
  | "cars"
  | "entries_left"
  | "paid_amount"
  | "balance_amount"
  | "event_day_amount"
  | "event_day_note"
  | "total_amount"
  | "laps"
  | "perks"
  | "game_codes"
  | "added_cars"
  | "all_cars"
  | "added_paid_amount"
  | "new_balance_amount"
  | "members_link"
  | "pay_link"
  | "buyer_name"
  | "recipient_first_name"
  | "login_code"
  | "event_date"
  | "venue"
  | "refund_amount"

export type TemplateGroup = "Sign-up" | "Payments" | "Event"
export const GROUPS: TemplateGroup[] = ["Sign-up", "Payments", "Event"]

export type TemplateDef = {
  id: TemplateId
  group: TemplateGroup
  name: string
  trigger: string
  sentTo: string
  previewTo: string
  /** Reminders only: how many days before or after. */
  delay: { label: string; days: number } | null
  /** Cannot be turned off (members need the login code to log in). */
  required?: boolean
  subject: string
  body: string
  placeholders: PlaceholderKey[]
}

/** The event numbers the default copy and the samples are written with. */
export type CopyConfig = PriceConfig & {
  entriesPerCar: number
  daysToFill: number
}

export const PLACEHOLDER_RE = /\{\{\s*([a-z_]+)\s*\}\}/gi

export type Vars = Partial<Record<PlaceholderKey, string>>

/** Swaps each {{placeholder}} for its value. Unknown or missing ones are left as they are. */
export function fillPlaceholders(text: string, vars: Vars): string {
  return text.replace(PLACEHOLDER_RE, (whole, key: string) => {
    const v = vars[key.toLowerCase() as PlaceholderKey]
    return typeof v === "string" ? v : whole
  })
}

/** Placeholders used in the text that this email does not offer. */
export function unknownPlaceholders(text: string, allowed: PlaceholderKey[]): string[] {
  const used = Array.from(text.matchAll(PLACEHOLDER_RE), (m) => m[1].toLowerCase())
  return Array.from(new Set(used)).filter((k) => !allowed.includes(k as PlaceholderKey))
}

const lines = (...l: string[]) => l.join("\n")

export function entriesPerCity(c: CopyConfig): number {
  return c.entriesPerCar * CARS.length
}

/** What is left for event day, as one sentence. */
export function eventDayNote(amount: number, paid: boolean): string {
  return amount > 0 && !paid
    ? `Your balance of ${inr(amount)} is due on event day. You pay it at the venue by scanning a UPI QR code.`
    : "There is nothing left to pay on event day."
}

/** The discounts and extras on a booking, one per line. */
export function perkLines(discountPercent: number, bonuses: string[]): string {
  return [...(discountPercent > 0 ? [`${discountPercent}% Early Bird Discount`] : []), "Free photoshoot", ...bonuses].map((x) => `- ${x}`).join("\n")
}

export function buildTemplates(c: CopyConfig): TemplateDef[] {
  const perCar = `${inr(c.preRegPerCar)} per car`
  const full = entriesPerCity(c)
  const game = "Turboride COINRUSH"
  const team = "Team Turboride"
  const help = `Need help? Reply to this email or call ${CONTACT.phoneLabel}.`
  const license = "Bring your physical driving license (LMV) or International Driving Permit."
  const eventDay = "{{event_day_note}}"
  const discount = c.discountPercent > 0 ? `${c.discountPercent}% Early Bird Discount` : ""
  const buyer = "asha@example.com"
  return [
    {
      id: "signup",
      group: "Sign-up",
      name: "Pre-registration confirmed",
      trigger: `Sent as soon as the pre-registration payment (${perCar}, or ${inr(c.preRegPerCar)} in total with that all-5-cars option) succeeds.`,
      sentTo: "The buyer",
      previewTo: buyer,
      delay: null,
      subject: "You are in, {{first_name}}. Your Speedfest spot in {{city}} is held",
      body: lines(
        "Hi {{first_name}},",
        "",
        `Your pre-registration for Turboride Speedfest in {{city}} is confirmed. We have received {{paid_amount}}.`,
        "",
        "Your cars: {{cars}} ({{laps}} laps in each).",
        "",
        "What happens next:",
        `1. {{city}} has {{entries_left}} entries left. When it fills all ${full}, we will email you and your second payment of {{balance_amount}} falls due.`,
        `2. ${eventDay}`,
        "",
        `If {{city}} does not fill all its entries within ${c.daysToFill} days, you get a full refund. If you prefer, you can take an entry in another city of your choice instead.`,
        "",
        "Locked in for you:",
        "{{perks}}",
        "",
        `You have {{game_codes}} for ${game}. Find them in the members area: {{members_link}}`,
        "",
        team,
      ),
      placeholders: ["first_name", "city", "cars", "laps", "paid_amount", "balance_amount", "event_day_amount", "event_day_note", "total_amount", "entries_left", "perks", "game_codes", "members_link"],
    },
    {
      id: "cars-added",
      group: "Sign-up",
      name: "Cars added to booking",
      trigger: "Sent as soon as a member adds cars from the members area and the payment succeeds.",
      sentTo: "The buyer",
      previewTo: buyer,
      delay: null,
      subject: "{{added_cars}} added to your Speedfest booking in {{city}}",
      body: lines(
        "Hi {{first_name}},",
        "",
        "We have added these cars to your Speedfest booking in {{city}}: {{added_cars}}.",
        "",
        "We have received {{added_paid_amount}}.",
        "",
        "Your cars now: {{all_cars}}.",
        "",
        `Your second payment is now {{new_balance_amount}}. It falls due when {{city}} fills all ${full} entries.`,
        "",
        `Each added car is ${DRIVE.lapsPerCar} laps${discount ? `, with the same ${discount}` : ""}.`,
        "",
        `Your new ${game} voucher codes, 1 for each car you added, are in the members area: {{members_link}}`,
        "",
        eventDay,
        "",
        team,
      ),
      placeholders: ["first_name", "city", "added_cars", "all_cars", "added_paid_amount", "new_balance_amount", "event_day_amount", "event_day_note", "members_link"],
    },
    {
      id: "gift",
      group: "Sign-up",
      name: "Gift email",
      trigger: 'Sent when the buyer picks "Tell them about the gift". Not sent for surprise gifts.',
      sentTo: "The gift recipient",
      previewTo: "rohan@example.com",
      delay: null,
      subject: "{{buyer_name}} has gifted you a Turboride Speedfest drive",
      body: lines(
        "Hi {{recipient_first_name}},",
        "",
        `{{buyer_name}} has pre-registered you for Turboride Speedfest in {{city}}. You will drive {{laps}} laps in each of these cars: {{cars}}.`,
        "",
        "To drive, you need a valid LMV driving license and experience driving an automatic car.",
        "",
        `We will announce the venue and date once {{city}} fills its ${full} entries.`,
        "",
        `Questions? Reply to this email or call ${CONTACT.phoneLabel}.`,
        "",
        team,
      ),
      placeholders: ["recipient_first_name", "buyer_name", "city", "cars", "laps"],
    },
    {
      id: "login-code",
      group: "Sign-up",
      name: "Login code",
      trigger: "Sent when a member asks to log in to the members area.",
      sentTo: "The member",
      previewTo: buyer,
      delay: null,
      required: true,
      subject: "{{login_code}} is your Speedfest login code",
      body: lines(
        "Hi {{first_name}},",
        "",
        "Your login code for the Speedfest members area is {{login_code}}.",
        "",
        "If you did not ask for this code, you can ignore this email.",
        "",
        team,
      ),
      placeholders: ["first_name", "login_code"],
    },
    {
      id: "city-full",
      group: "Payments",
      name: "City is full: second payment due",
      trigger: `Sent to every pre-registered driver in a city when it fills its ${full} entries.`,
      sentTo: "Every driver in the city",
      previewTo: buyer,
      delay: null,
      subject: "{{city}} is full. Your second payment of {{balance_amount}} is now due",
      body: lines(
        "Hi {{first_name}},",
        "",
        `{{city}} has filled all ${full} entries, so Speedfest is coming to your city.`,
        "",
        "Your second payment of {{balance_amount}} is now due. It confirms your seats for: {{cars}}.",
        "",
        "Pay here: {{pay_link}}",
        "",
        eventDay,
        "",
        "The venue and date will follow in a separate email.",
        "",
        team,
      ),
      placeholders: ["first_name", "city", "cars", "balance_amount", "event_day_amount", "event_day_note", "pay_link"],
    },
    {
      id: "second-reminder",
      group: "Payments",
      name: "Second payment reminder",
      trigger: "Sent if the second payment is still unpaid.",
      sentTo: "Drivers who have not paid",
      previewTo: buyer,
      delay: { label: "Days after the city fills", days: 3 },
      subject: "Reminder: your {{balance_amount}} Speedfest payment is pending",
      body: lines(
        "Hi {{first_name}},",
        "",
        "Your second payment of {{balance_amount}} for Speedfest in {{city}} is still pending.",
        "",
        "Pay here: {{pay_link}}",
        "",
        help,
        "",
        team,
      ),
      placeholders: ["first_name", "city", "balance_amount", "pay_link"],
    },
    {
      id: "second-received",
      group: "Payments",
      name: "Second payment received",
      trigger: "Sent as soon as the second payment succeeds.",
      sentTo: "The buyer",
      previewTo: buyer,
      delay: null,
      subject: "Payment received: {{balance_amount}} for Speedfest {{city}}",
      body: lines(
        "Hi {{first_name}},",
        "",
        "We have received your second payment of {{balance_amount}}. Your seats in {{city}} are confirmed.",
        "",
        `Your ${game} voucher codes are in the members area: {{members_link}}`,
        "",
        eventDay,
        "",
        team,
      ),
      placeholders: ["first_name", "city", "balance_amount", "event_day_amount", "event_day_note", "total_amount", "members_link"],
    },
    {
      id: "refund",
      group: "Payments",
      name: "Refund processed",
      trigger: "Sent when you refund a booking from the Bookings page.",
      sentTo: "The buyer",
      previewTo: buyer,
      delay: null,
      subject: "Your Speedfest refund of {{refund_amount}} has been processed",
      body: lines(
        "Hi {{first_name}},",
        "",
        "We have refunded {{refund_amount}} for your Speedfest booking in {{city}}. It goes back to the payment method you used.",
        "",
        help,
        "",
        team,
      ),
      placeholders: ["first_name", "city", "refund_amount"],
    },
    {
      id: "event-details",
      group: "Event",
      name: "Venue and date announced",
      trigger: "Sent to a city's drivers when you announce its venue and date (Settings, Event schedule).",
      sentTo: "Every driver in the city",
      previewTo: buyer,
      delay: null,
      subject: "Speedfest {{city}}: your venue and date",
      body: lines(
        "Hi {{first_name}},",
        "",
        "Speedfest {{city}} is set.",
        "",
        "Date: {{event_date}}",
        "Venue: {{venue}}",
        "Your cars: {{cars}}",
        "",
        license,
        "",
        eventDay,
        "",
        team,
      ),
      placeholders: ["first_name", "city", "cars", "event_date", "venue", "event_day_amount", "event_day_note"],
    },
    {
      id: "event-reminder",
      group: "Event",
      name: "Event reminder",
      trigger: "Sent ahead of the event day: the driver's booked session, or the city's first event date.",
      sentTo: "Every driver in the city",
      previewTo: buyer,
      delay: { label: "Days before the event", days: 3 },
      subject: "Speedfest {{city}} is close. See you on {{event_date}}",
      body: lines(
        "Hi {{first_name}},",
        "",
        "Speedfest {{city}} is on {{event_date}} at {{venue}}.",
        "",
        "Your cars: {{cars}}.",
        "",
        license,
        "",
        eventDay,
        "",
        "See you there.",
        team,
      ),
      placeholders: ["first_name", "city", "cars", "event_date", "venue", "event_day_amount", "event_day_note"],
    },
  ]
}

export const PLACEHOLDER_LABEL: Record<PlaceholderKey, string> = {
  first_name: "Driver's first name",
  city: "City",
  cars: "Cars picked",
  entries_left: "Entries left in the city",
  paid_amount: "Pre-registration paid",
  balance_amount: "Second payment, when the city fills",
  event_day_amount: "Balance due on event day",
  event_day_note: "Sentence about the event-day balance",
  laps: "Laps in each car",
  perks: "List of discounts and bonuses",
  game_codes: 'Number of voucher codes, such as "5 voucher codes"',
  total_amount: "Total price",
  added_cars: "Cars added",
  all_cars: "Every car in the booking, with the added ones",
  added_paid_amount: "Paid for the added cars",
  new_balance_amount: "Second payment after adding the cars",
  members_link: "Members area link",
  pay_link: "Payment link",
  buyer_name: "Buyer's full name",
  recipient_first_name: "Recipient's first name",
  login_code: "6-digit login code",
  event_date: "Event date",
  venue: "Venue",
  refund_amount: "Refund amount",
}

/** Placeholders a bulk email can use. */
export const BULK_PLACEHOLDERS: PlaceholderKey[] = ["first_name", "city", "cars", "balance_amount", "event_day_amount", "event_day_note", "members_link", "pay_link"]

/** Sample details for the preview and test emails (the prototype's Asha in Goa, 3 cars). */
export function sampleVars(c: CopyConfig): Vars {
  const city = CITIES.find((x) => x.id === "goa") ?? CITIES[0]
  const mine = ["porsche-911", "lamborghini-huracan", "ferrari-488"]
  const added = CARS.filter((x) => !mine.includes(x.id)).slice(0, 1).map((x) => x.id)
  const q = quote(mine.length, c)
  const qAdded = quote(added.length, c)
  const qAll = quote(mine.length + added.length, c)
  return {
    first_name: "Asha",
    city: city.name,
    cars: carNames(mine),
    entries_left: String(Math.max(0, entriesPerCity(c) - 89)),
    paid_amount: inr(q.preReg),
    balance_amount: inr(q.second),
    event_day_amount: inr(q.eventDay),
    event_day_note: eventDayNote(q.eventDay, false),
    total_amount: inr(q.total),
    laps: String(q.laps),
    perks: perkLines(c.discountPercent, []),
    game_codes: plural(q.gameCodes, "voucher code"),
    added_cars: carNames(added),
    all_cars: carNames([...mine, ...added]),
    added_paid_amount: inr(qAdded.preReg),
    new_balance_amount: inr(qAll.second),
    members_link: "[members area link]",
    pay_link: "[payment link]",
    buyer_name: "Asha Rao",
    recipient_first_name: "Rohan",
    login_code: "482913",
    event_date: "[event date]",
    venue: "[venue]",
    refund_amount: inr(q.preReg),
  }
}

export const BULK_AUDIENCES = [
  { id: "all", label: "All pre-registered members", detail: "Everyone with a booking, second payment done or not." },
  { id: "unpaid", label: "Second payment not done", detail: "Members who have paid the pre-registration only." },
  { id: "paid", label: "Second payment done", detail: "Members whose seats are confirmed." },
] as const
export type BulkAudience = (typeof BULK_AUDIENCES)[number]["id"]

export const SUBJECT_MAX = 200
export const BODY_MAX = 10000
