"use client"

import { Plus } from "lucide-react"
import { useState, useTransition } from "react"
import { addBookingAction } from "@/app/admin/actions"
import { btn, INPUT, LABEL } from "@/components/ui/btn"
import { inr } from "@/lib/speedfest/catalog"
import { COMBO_PACKAGES, quote, type PriceConfig } from "@/lib/speedfest/pricing"
import { Modal } from "@/components/ui/modal"
import { CHECKBOX, Notice, SELECT } from "./ui"

type Opt = { id: string; name: string }

const EMPTY = { name: "", email: "", phone: "", city: "", cars: [] as string[], payment: "prereg" as "prereg" | "full", reference: "", laps: 2, coupon: true, payForOne: false }

export function AddBookingButton({ cities, cars, price }: { cities: Opt[]; cars: Opt[]; price: PriceConfig }) {
  const [open, setOpen] = useState(false)
  const [f, setF] = useState(EMPTY)
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null)
  const [pending, start] = useTransition()
  const allCars = f.cars.length === cars.length
  const q = f.cars.length ? quote(f.cars.length, price, allCars ? { laps: f.laps, combo: f.coupon, payForOne: f.payForOne } : {}) : null
  const amount = q ? (f.payment === "full" ? q.preReg + q.second : q.preReg) : 0

  const close = () => {
    setOpen(false)
    setMsg(null)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setF(EMPTY)
          setMsg(null)
          setOpen(true)
        }}
        className={btn("primary", "h-10 px-4")}
      >
        <Plus />
        Add booking
      </button>
      <Modal
        open={open}
        onClose={close}
        title="Add a booking"
        lead="For a payment that went through but was not recorded, or one paid another way. No payment is taken, and the driver gets the usual confirmation email."
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            setMsg(null)
            start(async () => {
              try {
                const r = await addBookingAction({
                  name: f.name,
                  email: f.email,
                  phone: f.phone,
                  city: f.city,
                  cars: f.cars,
                  payment: f.payment,
                  reference: f.reference,
                  combo: allCars ? { laps: f.laps, coupon: f.coupon, payForOne: f.payForOne } : undefined,
                })
                if (r.ok) {
                  setMsg({ tone: "ok", text: r.message })
                  setF(EMPTY)
                } else setMsg({ tone: "error", text: r.error })
              } catch {
                setMsg({ tone: "error", text: "Something went wrong. Please try again." })
              }
            })
          }}
        >
          <Text id="ab-name" label="Driver's full name" value={f.name} onChange={(v) => setF({ ...f, name: v })} autoComplete="off" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Text id="ab-email" label="Email" type="email" value={f.email} onChange={(v) => setF({ ...f, email: v })} />
            <Text id="ab-phone" label="Mobile (10 digits)" type="tel" value={f.phone} onChange={(v) => setF({ ...f, phone: v })} />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="ab-city" className={LABEL}>
              City
            </label>
            <select id="ab-city" required value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} className={SELECT}>
              <option value="">Choose a city</option>
              {[...cities]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className={`${LABEL} mb-2`}>Cars</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {cars.map((c) => (
                <label key={c.id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className={CHECKBOX}
                    checked={f.cars.includes(c.id)}
                    onChange={(e) =>
                      setF({ ...f, cars: e.target.checked ? [...f.cars, c.id] : f.cars.filter((x) => x !== c.id) })
                    }
                  />
                  {c.name}
                </label>
              ))}
            </div>
          </fieldset>
          {allCars ? (
            <fieldset className="flex flex-col gap-2 rounded-lg border p-3">
              <legend className={`${LABEL} px-1`}>All {cars.length} cars</legend>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {COMBO_PACKAGES.map((p) => (
                  <label key={p.laps} className="flex items-center gap-2">
                    <input type="radio" name="ab-laps" className={CHECKBOX} checked={f.laps === p.laps} onChange={() => setF({ ...f, laps: p.laps })} />
                    {p.laps} laps per car
                  </label>
                ))}
              </div>
              {price.comboDiscountPercent > 0 ? (
                <label className="flex items-center gap-2">
                  <input type="checkbox" className={CHECKBOX} checked={f.coupon} onChange={(e) => setF({ ...f, coupon: e.target.checked })} />
                  Extra {price.comboDiscountPercent}% Supercar Combo Discount
                </label>
              ) : null}
              <label className="flex items-center gap-2">
                <input type="checkbox" className={CHECKBOX} checked={f.payForOne} onChange={(e) => setF({ ...f, payForOne: e.target.checked })} />
                Paid {inr(price.preRegPerCar)} first (1 game code), not {inr(price.preRegPerCar * cars.length)}
              </label>
            </fieldset>
          ) : null}
          <fieldset className="flex flex-col gap-2">
            <legend className={`${LABEL} mb-2`}>Payment to record as paid</legend>
            <label className="flex items-center gap-2">
              <input type="radio" name="ab-pay" className={CHECKBOX} checked={f.payment === "prereg"} onChange={() => setF({ ...f, payment: "prereg" })} />
              First payment only (pre-registration)
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="ab-pay" className={CHECKBOX} checked={f.payment === "full"} onChange={() => setF({ ...f, payment: "full" })} />
              First and second payment (seat confirmed)
            </label>
            <p className="text-sm text-muted-foreground">
              {q
                ? `${inr(amount)} for ${f.cars.length} car${f.cars.length === 1 ? "" : "s"}. ${f.payment === "full" ? "" : `When the city fills: ${inr(q.second)}. `}On event day: ${inr(q.eventDay)}.`
                : "Pick the cars to see the amount."}
            </p>
          </fieldset>
          <div className="flex flex-col gap-2">
            <Text id="ab-ref" label="Payment reference" value={f.reference} onChange={(v) => setF({ ...f, reference: v })} autoComplete="off" />
            <p className="text-sm text-muted-foreground">The gateway payment ID or bank reference (UTR) of the payment the customer made.</p>
          </div>
          {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className={btn("primary", "h-11 px-5")}>
              {pending ? "Adding…" : "Add booking"}
            </button>
            <button type="button" onClick={close} className={btn("outline", "h-11 px-5")}>
              {msg?.tone === "ok" ? "Close" : "Cancel"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  )
}

function Text({
  id,
  label,
  value,
  onChange,
  type = "text",
  autoComplete,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
  autoComplete?: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <input id={id} type={type} required value={value} autoComplete={autoComplete} maxLength={120} onChange={(e) => onChange(e.target.value)} className={INPUT} />
    </div>
  )
}

