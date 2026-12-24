"use client"

import { useState, useTransition } from "react"
import { saveProfileAction } from "@/app/admin/actions"
import { btn, INPUT, LABEL } from "@/components/ui/btn"
import { Card, Notice, Switch } from "../ui"

type Profile = { name: string; email: string; mobile: string; notifyOnBooking: boolean; dailySummary: boolean }

export function ProfileForm({ initial }: { initial: Profile }) {
  const [p, setP] = useState(initial)
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null)
  const [pending, start] = useTransition()

  const save = () =>
    start(async () => {
      setMsg(null)
      const r = await saveProfileAction({ ...p, password, confirm }).catch(() => ({ ok: false as const, error: "Something went wrong. Please try again." }))
      setMsg(r.ok ? { tone: "ok", text: r.message } : { tone: "error", text: r.error })
      if (r.ok) {
        setPassword("")
        setConfirm("")
      }
    })

  return (
    <Card title="Admin profile" lead="Your details and the alerts you get about Speedfest.">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label htmlFor="pf-name" className={LABEL}>
              Name
            </label>
            <input id="pf-name" value={p.name} maxLength={80} autoComplete="name" onChange={(e) => setP({ ...p, name: e.target.value })} className={INPUT} />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="pf-email" className={LABEL}>
              Email
            </label>
            <input
              id="pf-email"
              type="email"
              value={p.email}
              maxLength={120}
              autoComplete="email"
              onChange={(e) => setP({ ...p, email: e.target.value })}
              className={INPUT}
            />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="pf-mobile" className={LABEL}>
              Mobile number
            </label>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">+91</span>
              <input
                id="pf-mobile"
                type="tel"
                inputMode="numeric"
                value={p.mobile}
                onChange={(e) => setP({ ...p, mobile: e.target.value.replace(/\D/g, "").slice(0, 10) })}
                className={INPUT}
              />
            </div>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">Your email is where sign-up alerts, the daily summary and password reset links go.</p>

        <div className="flex flex-col gap-3 border-t pt-4">
          <Row
            label="Email me about every new pre-registration"
            hint="One email as soon as a payment succeeds."
            checked={p.notifyOnBooking}
            onChange={(x) => setP({ ...p, notifyOnBooking: x })}
          />
          <Row
            label="Send me a daily summary"
            hint="Yesterday's pre-registrations and refunds, each morning. Only sent if there were new pre-registrations."
            checked={p.dailySummary}
            onChange={(x) => setP({ ...p, dailySummary: x })}
          />
        </div>

        <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label htmlFor="pf-pw" className={LABEL}>
              New password
            </label>
            <input id="pf-pw" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={INPUT} />
            <p className="text-sm text-muted-foreground">Leave empty to keep your current password. At least 8 characters.</p>
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="pf-pw2" className={LABEL}>
              Confirm new password
            </label>
            <input id="pf-pw2" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={INPUT} />
          </div>
        </div>

        {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
        <button type="submit" disabled={pending} className={btn("primary", "h-11 self-start px-5")}>
          {pending ? "Saving…" : "Save changes"}
        </button>
      </form>
    </Card>
  )
}

function Row({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-0.5">
        <p className="font-medium">{label}</p>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      <Switch checked={checked} onChange={onChange} label={label} />
    </div>
  )
}
