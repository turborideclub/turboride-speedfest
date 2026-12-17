"use client"

import { useActionState, useState } from "react"
import { loginAction, requestResetAction } from "@/app/admin/actions"
import { btn, INPUT, LABEL } from "@/components/ui/btn"
import { Notice } from "./ui"

export function LoginForm({ next }: { next: string }) {
  const [mode, setMode] = useState<"login" | "reset">("login")
  const [email, setEmail] = useState("")
  return mode === "login" ? (
    <Login next={next} email={email} setEmail={setEmail} onForgot={() => setMode("reset")} />
  ) : (
    <Reset email={email} setEmail={setEmail} onBack={() => setMode("login")} />
  )
}

function Login({ next, email, setEmail, onForgot }: { next: string; email: string; setEmail: (v: string) => void; onForgot: () => void }) {
  const [state, action, pending] = useActionState(loginAction, null)
  const [show, setShow] = useState(false)
  return (
    <form action={action} className="flex flex-col gap-5 rounded-xl border bg-card p-5 sm:p-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl leading-none font-extrabold uppercase italic">Log in</h1>
        <p className="leading-relaxed text-muted-foreground">Use your admin email and password.</p>
      </div>
      <input type="hidden" name="next" value={next} />
      <div className="flex flex-col gap-2">
        <label htmlFor="admin-login-email" className={LABEL}>
          Email address
        </label>
        <input
          id="admin-login-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          maxLength={120}
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={INPUT}
        />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="admin-login-password" className={LABEL}>
          Password
        </label>
        <input
          id="admin-login-password"
          name="password"
          type={show ? "text" : "password"}
          autoComplete="current-password"
          maxLength={120}
          required
          className={INPUT}
        />
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={show} onChange={(e) => setShow(e.target.checked)} />
          Show password
        </label>
      </div>
      {state && !state.ok ? <Notice tone="error">{state.message}</Notice> : null}
      <button type="submit" disabled={pending} className={btn("primary", "h-11 px-6 text-base")}>
        {pending ? "Logging in…" : "Log in"}
      </button>
      <button type="button" onClick={onForgot} className="self-start text-sm font-medium underline-offset-4 hover:underline">
        Forgot your password?
      </button>
    </form>
  )
}

function Reset({ email, setEmail, onBack }: { email: string; setEmail: (v: string) => void; onBack: () => void }) {
  const [state, action, pending] = useActionState(requestResetAction, null)
  return (
    <form action={action} className="flex flex-col gap-5 rounded-xl border bg-card p-5 sm:p-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl leading-none font-extrabold uppercase italic">Reset password</h1>
        <p className="leading-relaxed text-muted-foreground">Enter your admin email and we will send you a link to set a new password.</p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="admin-reset-email" className={LABEL}>
          Email address
        </label>
        <input
          id="admin-reset-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          maxLength={120}
          required
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={INPUT}
        />
      </div>
      {state ? <Notice tone={state.ok ? "ok" : "error"}>{state.message}</Notice> : null}
      <button type="submit" disabled={pending} className={btn("primary", "h-11 px-6 text-base")}>
        {pending ? "Sending…" : "Send reset link"}
      </button>
      <button type="button" onClick={onBack} className="self-start text-sm font-medium underline-offset-4 hover:underline">
        Back to log in
      </button>
    </form>
  )
}
