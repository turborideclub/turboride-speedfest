"use client"

import { ArrowRight, Loader2 } from "lucide-react"
import { useState, useTransition } from "react"
import { payBalanceAction } from "@/app/members/actions"
import { btn } from "@/components/ui/btn"

/** The second-payment button: "Pay" once the city is full, "Pre-pay" before. */
export function PayBalance({ regId, label, primary, resumeUrl }: { regId: string; label: string; primary: boolean; resumeUrl: string | null }) {
  const [error, setError] = useState("")
  const [pending, start] = useTransition()

  if (resumeUrl) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">Your second payment is open.</p>
        <a href={resumeUrl} className={btn("primary", "h-12 px-6 text-base")}>
          Continue the payment
          <ArrowRight aria-hidden="true" data-icon="inline-end" />
        </a>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError("")
            const r = await payBalanceAction(regId)
            if (r.ok && r.redirectUrl) window.location.assign(r.redirectUrl)
            else if (!r.ok) setError(r.error)
          })
        }
        className={btn(primary ? "primary" : "outline", "h-12 px-6 text-base")}
      >
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        {label}
        {!pending ? <ArrowRight aria-hidden="true" data-icon="inline-end" /> : null}
      </button>
      {error ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
