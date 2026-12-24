"use client"

import { ArrowRight } from "lucide-react"
import { useActionState, useState } from "react"
import { sendContactMessage, type ContactState } from "@/app/actions/contact"
import { btn, INPUT, LABEL } from "@/components/ui/btn"
import { checkContact, CONTACT_MAX, type ContactErrors, type ContactValues } from "@/lib/speedfest/contact"
import { cn } from "@/lib/utils"

const EMPTY: ContactValues = { name: "", email: "", subject: "", message: "" }

const PLACEHOLDER = "Can you conduct the event in Lucknow?\nCan you add the BMW M4 to the event?\nI'm an influencer. Can I collaborate?"

export function ContactForm() {
  // A new key gives a fresh form for "Send another message".
  const [round, setRound] = useState(0)
  return <Form key={round} onAgain={() => setRound((n) => n + 1)} />
}

function Form({ onAgain }: { onAgain: () => void }) {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContactMessage, null)
  const [values, setValues] = useState(EMPTY)
  // Errors found in the browser; null means show what the server said.
  const [local, setLocal] = useState<ContactErrors | null>(null)
  const errors = local ?? (state && !state.ok ? state.errors : {})

  if (state?.ok) {
    return (
      <div role="status" className="flex flex-col items-start gap-4 self-start rounded-xl border bg-card p-5 sm:p-6">
        <div className="flex flex-col gap-1">
          <p className="text-lg font-semibold">Thanks, {state.name}.</p>
          <p className="leading-relaxed text-muted-foreground">We have your message and will get back to you soon.</p>
        </div>
        <button type="button" onClick={onAgain} className={btn("outline", "h-10 px-4")}>
          Send another message
        </button>
      </div>
    )
  }

  const field = (k: keyof ContactValues) => ({
    id: `contact-${k}`,
    name: k,
    value: values[k],
    maxLength: CONTACT_MAX[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setValues({ ...values, [k]: e.target.value })
      if (errors[k]) setLocal({ ...errors, [k]: undefined })
    },
    "aria-invalid": !!errors[k] || undefined,
    "aria-describedby": errors[k] ? `contact-${k}-error` : undefined,
  })
  const error = (k: keyof ContactValues) =>
    errors[k] ? (
      <p id={`contact-${k}-error`} role="alert" className="text-sm text-destructive">
        {errors[k]}
      </p>
    ) : null

  return (
    <form
      action={action}
      noValidate
      aria-label="Contact us"
      className="rounded-xl border bg-card p-5 sm:p-6"
      onSubmit={(e) => {
        const found = checkContact(values).errors
        const first = Object.keys(found)[0]
        if (!first) return setLocal(null)
        e.preventDefault()
        setLocal(found)
        document.getElementById(`contact-${first}`)?.focus()
      }}
    >
      <div className="flex w-full flex-col gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex w-full flex-col gap-2">
            <label className={LABEL} htmlFor="contact-name">Name</label>
            <input {...field("name")} autoComplete="name" className={INPUT} />
            {error("name")}
          </div>
          <div className="flex w-full flex-col gap-2">
            <label className={LABEL} htmlFor="contact-email">Email</label>
            <input {...field("email")} type="email" inputMode="email" autoComplete="email" className={INPUT} />
            {error("email")}
          </div>
        </div>
        <div className="flex w-full flex-col gap-2">
          <label className={LABEL} htmlFor="contact-subject">Subject</label>
          <input {...field("subject")} className={INPUT} />
          {error("subject")}
        </div>
        <div className="flex w-full flex-col gap-2">
          <label className={LABEL} htmlFor="contact-message">Message</label>
          <textarea {...field("message")} rows={4} placeholder={PLACEHOLDER} className={cn(INPUT, "field-sizing-content h-auto min-h-28 py-2")} />
          {error("message")}
        </div>
        {state && !state.ok && state.message ? (
          <p role="status" className="text-sm text-destructive">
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
