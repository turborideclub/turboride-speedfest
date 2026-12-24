"use client"

import { ArrowRight, Check, Loader2, Plus } from "lucide-react"
import { useState, useTransition } from "react"
import { addCarsAction } from "@/app/members/actions"
import { btn } from "@/components/ui/btn"
import { Modal } from "@/components/ui/modal"
import { DRIVE, KM_PER_CAR, carsLabel, inr, inrK } from "@/lib/speedfest/catalog"

type Addable = { id: string; name: string; image: string; left: number }

export function AddCars({
  regId,
  cityName,
  addable,
  closedReason,
  pricePerCar,
  discountPerCar,
  addCar,
  secondPaid,
  entriesPerCar,
  entriesPerCity,
  gstPercent,
  openPayment,
}: {
  regId: string
  cityName: string
  addable: Addable[]
  closedReason: string | null
  pricePerCar: number
  discountPerCar: number
  addCar: { today: number; second: number; eventDay: number }
  secondPaid: boolean
  entriesPerCar: number
  entriesPerCity: number
  gstPercent: number
  openPayment: { url: string; carNames: string } | null
}) {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [error, setError] = useState("")
  const [pending, start] = useTransition()

  if (closedReason) return <p className="text-sm leading-relaxed text-muted-foreground">{closedReason}</p>
  if (!addable.length) return null

  const n = picked.length
  const today = addCar.today
  const discountPct = pricePerCar > 0 ? Math.round((discountPerCar / pricePerCar) * 100) : 0
  const others = addable.length === 1 ? `the ${addable[0].name}` : `any of the other ${addable.length} cars`

  const submit = () => {
    if (!n) {
      setError("Pick at least one car to add.")
      return
    }
    setError("")
    start(async () => {
      const r = await addCarsAction(regId, picked)
      if (r.ok && r.redirectUrl) window.location.assign(r.redirectUrl)
      else if (!r.ok) setError(r.error)
    })
  }

  return (
    <>
      <p className="text-sm leading-relaxed text-muted-foreground">
        Changed your mind? You can add {others} while entries last in {cityName}.
      </p>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={btn("outline", "h-12 px-6 text-base")}>
        <Plus aria-hidden="true" data-icon="inline-start" />
        Add more cars
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add more cars"
        lead={`Pick the cars to add to your booking in ${cityName}. Each one is ${DRIVE.lapsPerCar} laps, with ${discountPct > 0 ? `the same ${discountPct}% Early Bird Discount and ` : ""}1 game code per car.`}
      >
        <div className="flex flex-col gap-5">
          {openPayment ? (
            <div className="flex flex-col gap-3 rounded-lg border bg-secondary p-4">
              <p className="leading-relaxed font-medium">You have a payment open for the {openPayment.carNames}.</p>
              <a href={openPayment.url} className={btn("primary", "h-11 w-fit px-5 text-base")}>
                Continue the payment
                <ArrowRight aria-hidden="true" data-icon="inline-end" />
              </a>
            </div>
          ) : null}
          <fieldset className="flex flex-col gap-3">
            <legend className="sr-only">Cars to add</legend>
            {addable.map((c) => {
              const soldOut = c.left <= 0
              const checked = picked.includes(c.id)
              return (
                <label
                  key={c.id}
                  className="flex cursor-pointer items-center gap-4 rounded-lg border bg-muted/40 p-3 has-checked:border-primary has-checked:bg-band-primary/40 has-disabled:cursor-not-allowed has-disabled:opacity-60 has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                >
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={checked}
                    disabled={soldOut}
                    onChange={(e) => {
                      setError("")
                      setPicked((p) => (e.target.checked ? [...p, c.id] : p.filter((x) => x !== c.id)))
                    }}
                  />
                  <span
                    aria-hidden="true"
                    className="flex size-5 shrink-0 items-center justify-center rounded border border-input bg-card peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground"
                  >
                    {checked ? <Check className="size-3.5" /> : null}
                  </span>
                  <img src={c.image} alt="" width={80} height={50} className="aspect-[16/10] w-20 shrink-0 rounded-md object-cover" />
                  <span className="flex min-w-0 flex-col">
                    <span className="font-semibold">{c.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {soldOut
                        ? `Sold out in ${cityName}`
                        : `${DRIVE.lapsPerCar} laps · ${KM_PER_CAR} km · ${Math.min(c.left, entriesPerCar)} of ${entriesPerCar} left in ${cityName}`}
                    </span>
                  </span>
                </label>
              )
            })}
          </fieldset>

          {n ? (
            <div className="flex flex-col gap-3 rounded-lg border bg-muted/60 p-4">
              <dl className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted-foreground">
                    Speedfest drive <span className="whitespace-nowrap">({carsLabel(n)} × {inrK(pricePerCar)})</span>
                  </dt>
                  <dd className="font-medium tabular-nums">{inr(n * pricePerCar)}</dd>
                </div>
                {discountPerCar > 0 ? (
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-muted-foreground">Early Bird Discount ({discountPct}%)</dt>
                    <dd className="font-medium tabular-nums">− {inr(n * discountPerCar)}</dd>
                  </div>
                ) : null}
              </dl>
              <div className="h-px bg-border" />
              <div className="flex items-baseline justify-between gap-4">
                <div className="flex flex-col">
                  <p className="font-semibold">Pay today</p>
                  <p className="text-sm text-muted-foreground">
                    {!secondPaid ? "Pre-registration" : addCar.eventDay > 0 ? "Pre-registration and city-fill payment" : "Paid in full"} · {carsLabel(n)} × {inr(today)}
                  </p>
                </div>
                <p className="text-xl font-semibold tabular-nums">{inr(n * today)}</p>
              </div>
              {secondPaid && addCar.eventDay <= 0 ? (
                <p className="text-sm text-muted-foreground">Your booking is paid in full, so new cars are paid in full now.</p>
              ) : null}
              {[
                { label: "Added to your city-fill payment", note: `Due when ${cityName} fills its ${entriesPerCity} entries`, amount: addCar.second },
                { label: "Added to your event-day balance", note: "Paid by UPI at the venue", amount: addCar.eventDay },
              ]
                .filter((x) => x.amount > 0)
                .map((x) => (
                  <div key={x.label} className="flex items-baseline justify-between gap-4">
                    <div className="flex flex-col">
                      <p>{x.label}</p>
                      <p className="text-sm text-muted-foreground">{x.note}</p>
                    </div>
                    <p className="font-medium tabular-nums">{inr(n * x.amount)}</p>
                  </div>
                ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Pick at least one car to add.</p>
          )}

          {error ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          ) : null}
          <button type="button" onClick={submit} disabled={pending} className={btn("primary", "h-12 px-6 text-base")}>
            {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            {n ? `Pay ${inr(n * today)} and add ${carsLabel(n)}` : "Add cars"}
            {!pending ? <ArrowRight aria-hidden="true" data-icon="inline-end" /> : null}
          </button>
          <p className="text-center text-sm text-muted-foreground">All amounts include {gstPercent}% GST.</p>
        </div>
      </Modal>
    </>
  )
}
