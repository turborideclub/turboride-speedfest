"use client"

import { ArrowRight } from "lucide-react"
import { useActionState } from "react"
import { sendContactMessage, type ContactState } from "@/app/actions/contact"
import { btn, INPUT, LABEL } from "@/components/ui/btn"
import { cn } from "@/lib/utils"

export function ContactForm() {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContactMessage, null)
  return (
    <form action={action} aria-label="Contact us" className="rounded-xl border bg-card p-5 sm:p-6">
      <div className="flex w-full flex-col gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex w-full flex-col gap-2">
            <label className={LABEL} htmlFor="contact-name">Name</label>
            <input id="contact-name" name="name" autoComplete="name" required maxLength={80} className={INPUT} />
          </div>
          <div className="flex w-full flex-col gap-2">
            <label className={LABEL} htmlFor="contact-mobile">Mobile number</label>
            <input id="contact-mobile" name="mobile" type="tel" inputMode="numeric" autoComplete="tel-national" required maxLength={10} className={INPUT} />
          </div>
        </div>
        <div className="flex w-full flex-col gap-2">
          <label className={LABEL} htmlFor="contact-message">Message</label>
          <textarea
            id="contact-message"
            name="message"
            rows={3}
            maxLength={500}
            required
            className={cn(INPUT, "field-sizing-content h-auto min-h-24 py-2")}
          />
        </div>
        {state ? (
          <p role="status" className={cn("text-sm", state.ok ? "text-foreground" : "text-destructive")}>
            {state.message}
          </p>
        ) : null}
        <div className="flex flex-col sm:flex-row">
          <button type="submit" disabled={pending} className={btn("primary", "h-12 px-6 text-base")}>
            {pending ? "Sending…" : "Send message"}
            <ArrowRight aria-hidden="true" data-icon="inline-end" />
          </button>
        </div>
      </div>
    </form>
  )
}
