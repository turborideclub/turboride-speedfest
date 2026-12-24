"use client"

import { Loader2 } from "lucide-react"
import { useCallback, useEffect, useState, useTransition } from "react"
import { eventDayPaidAction, getBookingAction, moveAction, refundAction, resendAction } from "@/app/admin/actions"
import { btn, INPUT, LABEL } from "@/components/ui/btn"
import type { BookingDetail, BookingStatus } from "@/lib/speedfest/admin/bookings"
import { fmtDate, fmtDateTime, fmtEventDate } from "@/lib/speedfest/admin/format"
import { CARS, CITIES, carNames, inr } from "@/lib/speedfest/catalog"
import { formatTime } from "@/lib/speedfest/schedule"
import { Modal } from "@/components/ui/modal"
import { CHECKBOX, Notice, Pill, SELECT, StatusBadge } from "./ui"

type Msg = { tone: "ok" | "error"; text: string } | null

const ACTION_LABEL: Record<string, string> = {
  refund: "Marked as refunded",
  move: "Moved city",
  resend_confirmation: "Confirmation email resent",
  manual_booking: "Added by hand",
  event_day_paid: "Marked the event-day balance as paid",
}

export function BookingDialog({
  id,
  onClose,
  statusLabels,
}: {
  id: string | null
  onClose: () => void
  statusLabels: Record<BookingStatus, string>
}) {
  const [b, setB] = useState<BookingDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState<Msg>(null)
  const [moveTo, setMoveTo] = useState("")
  const [confirmRefund, setConfirmRefund] = useState(false)
  const [emailBuyer, setEmailBuyer] = useState(true)
  const [confirmBalance, setConfirmBalance] = useState(false)
  const [upiRef, setUpiRef] = useState("")
  const [pending, start] = useTransition()

  const load = useCallback(async (bookingId: string) => {
    setLoading(true)
    try {
      const d = await getBookingAction(bookingId)
      setB(d)
      if (!d) setMsg({ tone: "error", text: "Booking not found, or your session has ended." })
    } catch {
      setMsg({ tone: "error", text: "Could not load the booking." })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setB(null)
    setMsg(null)
    setMoveTo("")
    setConfirmRefund(false)
    setEmailBuyer(true)
    setConfirmBalance(false)
    setUpiRef("")
    if (id) void load(id)
  }, [id, load])

  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) =>
    start(async () => {
      setMsg(null)
      try {
        const r = await fn()
        if (r.ok && id) {
          // Reload first, so the message and the new state show together.
          await load(id)
          setConfirmRefund(false)
          setConfirmBalance(false)
          setMoveTo("")
        }
        setMsg(r.ok ? { tone: "ok", text: r.message ?? "Done." } : { tone: "error", text: r.error ?? "Something went wrong." })
      } catch {
        setMsg({ tone: "error", text: "Something went wrong. Please try again." })
      }
    })

  const paidPre = b?.payments.find((p) => p.kind === "prereg" && p.status === "paid")
  const paidBalance = b?.payments.find((p) => p.kind === "balance" && p.status === "paid")
  const paidEventDay = b?.payments.find((p) => p.kind === "event_day" && p.status === "paid")
  const paidAddons = b?.payments.filter((p) => p.kind === "addon" && p.status === "paid") ?? []
  // The first payment row shows the sign-up payment; cars added later have their own rows.
  const preAmount = paidPre?.amount ?? b?.preRegAmount ?? 0
  const forOneCar = b ? b.carCount > 1 && b.gameCodeCount === 1 : false
  const preCars = b && b.preRegPerCar > 0 ? Math.round(preAmount / b.preRegPerCar) : (b?.carCount ?? 0)
  const entriesLeft = b ? Math.max(0, b.entriesPerCity - b.cityFilled) : 0
  const isPaid = b && (b.status === "prereg" || b.status === "balance_due" || b.status === "confirmed")
  const discountPct = b && b.pricePerCar ? Math.round((b.discountPerCar / b.pricePerCar) * 100) : 0

  return (
    <Modal
      open={!!id}
      onClose={onClose}
      wide
      title={b ? b.buyerName : id ?? ""}
      lead={b ? `${b.id} · ${b.cityName} · Booked ${fmtDateTime(b.bookedOn)}` : undefined}
    >
      {loading && !b ? (
        <p className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading…
        </p>
      ) : null}
      {b ? (
        <div className="flex flex-col gap-6">
          <dl className="grid gap-4 sm:grid-cols-2">
            <Field label="Email">{b.buyerEmail}</Field>
            <Field label="Mobile">+91 {b.buyerPhone}</Field>
            <Field label="Booked for">
              {b.isGift ? `Gift for ${b.recipientName ?? ""}${b.recipientEmail ? ` (${b.recipientEmail})` : ""}` : "Self"}
            </Field>
            {b.isGift ? (
              <Field label="Gift email">{b.notifyRecipient ? "Sent to the recipient" : "Not sent (buyer tells them)"}</Field>
            ) : null}
            {b.isGift && b.recipientPhone ? <Field label="Recipient mobile">+91 {b.recipientPhone}</Field> : null}
            <Field label="Status">
              <StatusBadge status={b.status} label={statusLabels[b.status]} />
            </Field>
            {b.movedFrom ? <Field label="Moved from">{cityName(b.movedFrom)}</Field> : null}
            <div className="sm:col-span-2">
              <Field label={`Game voucher codes (${forOneCar ? "1 in total" : "1 per car"})`}>{b.gameCodes.length ? b.gameCodes.join(", ") : "Issued once paid"}</Field>
            </div>
          </dl>

          <div className="flex flex-col gap-2">
            <h3 className="text-lg font-semibold">
              Cars ({b.carIds.length} car{b.carIds.length === 1 ? "" : "s"})
            </h3>
            <div className="flex flex-wrap gap-2">
              {b.carIds.map((c) => (
                <Pill key={c}>{CARS.find((x) => x.id === c)?.name ?? c}</Pill>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              {b.carCount} car{b.carCount === 1 ? "" : "s"} ({b.lapsPerCar} laps each) × {inr(b.pricePerCar)}
              {discountPct > 0 ? `, less the ${discountPct}% Early Bird Discount` : ""}
              {b.comboDiscount > 0 ? ` and the Supercar Combo Discount` : ""}: {inr(b.total)} including GST.
            </p>
            {b.bonuses.length ? (
              <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
                {b.bonuses.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="text-lg font-semibold">Payments</h3>
            <div className="divide-y rounded-lg border">
              <PayRow
                title="Pre-registration"
                badge={b.status === "unpaid" ? <Pill tone="outline">Not paid</Pill> : <Pill>Paid</Pill>}
                amount={preAmount}
                note={
                  b.status === "unpaid"
                    ? "The buyer started but did not finish paying. No entries are held."
                    : `${forOneCar ? `Chose to pay ${inr(preAmount)} today` : `${preCars} car${preCars === 1 ? "" : "s"} × ${inr(b.preRegPerCar)}`}.${b.preRegPaidOn ? ` Paid on ${fmtDate(b.preRegPaidOn)}.` : ""}${paidPre?.gatewayPaymentId ? ` Ref ${paidPre.gatewayPaymentId}${paidPre.gateway === "manual" ? " (added by hand)" : ""}.` : ""}`
                }
              />
              <PayRow
                title={b.secondPercent ? `Second payment (${b.secondPercent}%)` : "Second payment (balance)"}
                badge={
                  b.balancePaidOn ? (
                    <Pill>Paid</Pill>
                  ) : b.status === "balance_due" ? (
                    <Pill tone="primary">Due now</Pill>
                  ) : (
                    <Pill tone="outline">Upcoming</Pill>
                  )
                }
                amount={b.balanceAmount}
                note={
                  b.balancePaidOn
                    ? `Paid on ${fmtDate(b.balancePaidOn)}. The seats are confirmed.${paidBalance?.gatewayPaymentId ? ` Ref ${paidBalance.gatewayPaymentId}.` : ""}`
                    : b.status === "balance_due"
                      ? `${b.cityName} is full, so the second payment is due.`
                      : `Due when ${b.cityName} fills its ${b.entriesPerCity} entries. ${entriesLeft} to go.`
                }
              />
              {b.eventDayAmount > 0 ? (
                <PayRow
                  title="Event-day balance"
                  badge={b.eventDayPaidOn ? <Pill>Paid</Pill> : <Pill tone="outline">Upcoming</Pill>}
                  amount={b.eventDayAmount}
                  note={
                    b.eventDayPaidOn
                      ? `Marked as paid on ${fmtDate(b.eventDayPaidOn)}.${paidEventDay?.gatewayPaymentId ? ` UPI ref ${paidEventDay.gatewayPaymentId}.` : ""}`
                      : "Paid at the venue by UPI."
                  }
                />
              ) : null}
              {paidAddons.map((p) => (
                <PayRow
                  key={p.id}
                  title="Cars added"
                  badge={<Pill>Paid</Pill>}
                  amount={p.amount}
                  note={`${p.carIds.length ? `${carNames(p.carIds)}, added in the members area.` : "Added in the members area."}${p.paidOn ? ` Paid on ${fmtDate(p.paidOn)}.` : ""}${p.gatewayPaymentId ? ` Ref ${p.gatewayPaymentId}.` : ""}`}
                />
              ))}
              {b.refundedOn ? (
                <PayRow
                  title="Refund"
                  badge={<Pill tone="outline">Refunded</Pill>}
                  amount={b.refundAmount ?? 0}
                  note={`Marked as refunded on ${fmtDate(b.refundedOn)}.`}
                />
              ) : null}
            </div>
          </div>

          {b.status === "confirmed" && b.eventDayAmount > 0 && !b.eventDayPaidOn ? (
            confirmBalance ? (
              <div className="flex flex-col gap-3 rounded-lg border border-primary/40 bg-band-primary/40 p-4">
                <p className="font-semibold">Mark the {inr(b.eventDayAmount)} balance as paid?</p>
                <p className="text-sm leading-relaxed">Check that the UPI payment has arrived first. It cannot be undone.</p>
                <div className="flex flex-col gap-2">
                  <label htmlFor="upi-ref" className={LABEL}>
                    UPI reference (optional)
                  </label>
                  <input id="upi-ref" className={INPUT} maxLength={80} autoComplete="off" value={upiRef} onChange={(e) => setUpiRef(e.target.value)} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={pending} onClick={() => run(() => eventDayPaidAction(b.id, upiRef))} className={btn("primary", "h-10 px-4")}>
                    Yes, mark as paid
                  </button>
                  <button type="button" onClick={() => setConfirmBalance(false)} className={btn("outline", "h-10 px-4")}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" disabled={pending} onClick={() => setConfirmBalance(true)} className={btn("primary", "h-10 self-start px-4")}>
                Mark balance as paid
              </button>
            )
          ) : null}

          {isPaid ? (
            <div className="flex flex-col gap-2">
              <h3 className="text-lg font-semibold">Drive sessions</h3>
              {b.drives.length ? (
                <ul className="divide-y rounded-lg border">
                  {b.drives.map((d) => (
                    <li key={d.carId} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 p-3">
                      <span className="font-medium">{CARS.find((c) => c.id === d.carId)?.name ?? d.carId}</span>
                      <span className="text-sm text-muted-foreground">
                        {fmtEventDate(d.date)}, {formatTime(d.start)} to {formatTime(d.end)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {b.balancePaidOn
                    ? "No session picked yet. The driver picks one in the members area."
                    : "The driver picks a session in the members area once the second payment is done."}
                </p>
              )}
            </div>
          ) : null}

          {isPaid ? (
            <div className="flex flex-col gap-4 border-t pt-5">
              <div className="flex flex-col gap-2">
                <label htmlFor="move-city" className={LABEL}>
                  Move to another city
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <select id="move-city" value={moveTo} onChange={(e) => setMoveTo(e.target.value)} className={SELECT}>
                    <option value="">Choose a city</option>
                    {b.moveOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.entriesLeft} entries left)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!moveTo || pending}
                    onClick={() => run(() => moveAction(b.id, moveTo))}
                    className={btn("outline", "h-11 px-4")}
                  >
                    Move booking
                  </button>
                </div>
                <p className="text-sm text-muted-foreground">The list only has cities with an entry left for every car in this booking.</p>
              </div>

              {confirmRefund ? (
                <div className="flex flex-col gap-3 rounded-lg border border-primary/40 bg-band-primary/40 p-4">
                  <p className="font-semibold">Mark {inr(b.paid)} as refunded?</p>
                  <p className="text-sm leading-relaxed">
                    Refund the money in the Razorpay dashboard first. This records the refund and frees {b.carIds.length} entr
                    {b.carIds.length === 1 ? "y" : "ies"} in {b.cityName}. It cannot be undone.
                  </p>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className={CHECKBOX} checked={emailBuyer} onChange={(e) => setEmailBuyer(e.target.checked)} />
                    Email the buyer that the refund is done
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => run(() => refundAction(b.id, emailBuyer))}
                      className={btn("primary", "h-10 px-4")}
                    >
                      Yes, mark as refunded
                    </button>
                    <button type="button" onClick={() => setConfirmRefund(false)} className={btn("outline", "h-10 px-4")}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={pending} onClick={() => run(() => resendAction(b.id))} className={btn("outline", "h-10 px-4")}>
                    Resend confirmation email
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => setConfirmRefund(true)}
                    className={btn("ghost", "h-10 bg-band-primary px-4 text-primary hover:bg-band-primary/70 hover:text-primary")}
                  >
                    Refund {inr(b.paid)}
                  </button>
                </div>
              )}
            </div>
          ) : null}

          {pending ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Working…
            </p>
          ) : null}
          {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}

          {b.log.length ? (
            <div className="flex flex-col gap-2 border-t pt-5">
              <h3 className="text-sm font-semibold">Admin history</h3>
              <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
                {b.log.map((l, i) => (
                  <li key={i}>
                    {fmtDateTime(l.on)}: {ACTION_LABEL[l.action] ?? l.action}
                    {l.action === "move" && l.detail ? ` (${cityName(String(l.detail.from))} to ${cityName(String(l.detail.to))})` : ""} by {l.by}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : msg ? (
        <Notice tone={msg.tone}>{msg.text}</Notice>
      ) : null}
    </Modal>
  )
}

function cityName(id: string): string {
  return CITIES.find((c) => c.id === id)?.name ?? id
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  )
}

function PayRow({ title, badge, amount, note }: { title: string; badge: React.ReactNode; amount: number; note: string }) {
  return (
    <div className="flex items-start justify-between gap-4 p-3">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          {title} {badge}
        </p>
        <p className="text-sm text-muted-foreground">{note}</p>
      </div>
      <p className="font-semibold tabular-nums">{inr(amount)}</p>
    </div>
  )
}
