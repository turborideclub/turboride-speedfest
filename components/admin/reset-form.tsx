"use client"

import { useActionState } from "react"
import { resetPasswordAction } from "@/app/admin/actions"
import { btn, INPUT, LABEL } from "@/components/ui/btn"
import { Notice } from "./ui"

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, null)
  if (state?.ok) {
    return (
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-5 sm:p-6">
        <h1 className="font-display text-4xl leading-none font-extrabold uppercase italic">Password set</h1>
        <Notice tone="ok">{state.message}</Notice>
        <a href="/admin/login" className={btn("primary", "h-11 px-6 text-base")}>
          Log in
        </a>
      </div>
    )
  }
  return (
    <form action={action} className="flex flex-col gap-5 rounded-xl border bg-card p-5 sm:p-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl leading-none font-extrabold uppercase italic">New password</h1>
        <p className="leading-relaxed text-muted-foreground">At least 8 characters.</p>
      </div>
      <input type="hidden" name="token" value={token} />
      <div className="flex flex-col gap-2">
        <label htmlFor="reset-password" className={LABEL}>
          New password
        </label>
        <input id="reset-password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={120} required className={INPUT} />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="reset-confirm" className={LABEL}>
          Confirm new password
        </label>
        <input id="reset-confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} maxLength={120} required className={INPUT} />
      </div>
      {state && !state.ok ? <Notice tone="error">{state.message}</Notice> : null}
      <button type="submit" disabled={pending} className={btn("primary", "h-11 px-6 text-base")}>
        {pending ? "Saving…" : "Set password"}
      </button>
    </form>
  )
}
