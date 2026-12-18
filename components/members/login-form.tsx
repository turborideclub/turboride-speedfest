"use client"

import { ArrowRight, Loader2 } from "lucide-react"
import { useActionState, useEffect, useRef } from "react"
import { loginAction, type LoginState } from "@/app/members/actions"
import { btn, INPUT, LABEL } from "@/components/ui/btn"

const LINK_BTN = "inline-flex h-9 items-center text-sm font-medium text-primary underline-offset-4 hover:underline disabled:opacity-50"

export function LoginForm({ next, preRegLabel }: { next: string; preRegLabel: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {
    step: "email",
    email: "",
    error: null,
    notice: null,
  })
  const codeRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (state.step === "code") codeRef.current?.focus()
    else if (state.error) emailRef.current?.focus()
  }, [state])

  return (
    <div className="flex flex-col gap-6">
      <form action={action} noValidate className="flex flex-col gap-5 rounded-xl border bg-card p-5 sm:p-6">
        <input type="hidden" name="next" value={next} />
        {state.step === "email" ? (
          <>
            <div className="flex flex-col gap-2">
              <label htmlFor="member-email" className={LABEL}>
                Email address
              </label>
              <input
                ref={emailRef}
                id="member-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                defaultValue={state.email}
                aria-invalid={state.error ? true : undefined}
                aria-describedby={state.error ? "login-error" : undefined}
                className={`${INPUT} h-12`}
              />
            </div>
            <button type="submit" name="intent" value="send" disabled={pending} className={btn("primary", "h-12 px-6 text-base")}>
              {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              Send login code
              {!pending ? <ArrowRight aria-hidden="true" data-icon="inline-end" /> : null}
            </button>
          </>
        ) : (
          <>
            <input type="hidden" name="email" value={state.email} />
            <p className="leading-relaxed break-words">
              We sent a 6-digit code to <span className="font-semibold">{state.email}</span>.
            </p>
            <div className="flex flex-col gap-2">
              <label htmlFor="login-code" className={LABEL}>
                Login code
              </label>
              <input
                ref={codeRef}
                id="login-code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                aria-invalid={state.error ? true : undefined}
                aria-describedby={`login-code-hint${state.error ? " login-error" : ""}`}
                className={`${INPUT} h-12 text-center text-xl font-semibold tracking-widest md:text-xl`}
              />
              <p id="login-code-hint" className="text-sm text-muted-foreground">
                Enter the 6-digit code from your email. It works for 10 minutes.
              </p>
            </div>
            <button type="submit" name="intent" value="verify" disabled={pending} className={btn("primary", "h-12 px-6 text-base")}>
              {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              Log in
              {!pending ? <ArrowRight aria-hidden="true" data-icon="inline-end" /> : null}
            </button>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <button type="submit" name="intent" value="resend" disabled={pending} formNoValidate className={LINK_BTN}>
                Resend code
              </button>
              <button type="submit" name="intent" value="change" disabled={pending} formNoValidate className={LINK_BTN}>
                Use a different email
              </button>
            </div>
          </>
        )}
        {state.error ? (
          <p id="login-error" role="alert" className="text-sm font-medium text-destructive">
            {state.error}
          </p>
        ) : null}
        {state.notice ? (
          <p role="status" className="text-sm font-medium">
            {state.notice}
          </p>
        ) : null}
      </form>
      <p className="text-muted-foreground">
        Not pre-registered yet?{" "}
        <a href="/#register" className="font-medium text-foreground underline underline-offset-4 hover:text-primary">
          {preRegLabel}
        </a>
      </p>
    </div>
  )
}
