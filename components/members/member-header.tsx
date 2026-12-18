"use client"

import { ExternalLink, LifeBuoy, Loader2, LogOut, Menu, UserRound } from "lucide-react"
import { useEffect, useRef, useState, useTransition } from "react"
import { logoutAction, updateProfileAction } from "@/app/members/actions"
import { btn, INPUT, LABEL } from "@/components/ui/btn"
import { Modal } from "@/components/ui/modal"
import { CONTACT } from "@/lib/speedfest/catalog"

type Profile = { regId: string; name: string; email: string; phone: string; cityName: string }

const ITEM = "flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-base outline-none hover:bg-accent focus-visible:bg-accent [&_svg]:size-4"

export function MemberHeader({ profile }: { profile: Profile | null }) {
  const [open, setOpen] = useState(false)
  const [dialog, setDialog] = useState<"profile" | "support" | null>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    wrap.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus()
    return () => {
      document.removeEventListener("mousedown", onDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  const pick = (d: "profile" | "support") => {
    setOpen(false)
    setDialog(d)
  }

  return (
    <header className="border-b">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <a className="font-display text-2xl leading-none font-extrabold uppercase italic" href="/">
          Turboride <span className="text-primary">Speedfest</span>
        </a>
        {profile ? (
          <div ref={wrap} className="relative">
            <button
              ref={trigger}
              type="button"
              aria-label="Account menu"
              aria-haspopup="menu"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className={btn("outline", "size-10 p-0")}
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
            {open ? (
              <div
                role="menu"
                aria-label="Account"
                onKeyDown={(e) => {
                  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return
                  e.preventDefault()
                  const items = Array.from(wrap.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])
                  const i = items.indexOf(document.activeElement as HTMLElement)
                  items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length]?.focus()
                }}
                className="absolute right-0 mt-2 w-64 rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg"
              >
                <div className="flex flex-col px-3 py-2">
                  <p className="truncate font-semibold">{profile.name}</p>
                  <p className="truncate text-sm text-muted-foreground">{profile.email}</p>
                </div>
                <div role="separator" className="-mx-1 my-1 h-px bg-border" />
                {profile.regId ? (
                  <button type="button" role="menuitem" tabIndex={-1} className={ITEM} onClick={() => pick("profile")}>
                    <UserRound aria-hidden="true" />
                    Profile
                  </button>
                ) : null}
                <button type="button" role="menuitem" tabIndex={-1} className={ITEM} onClick={() => pick("support")}>
                  <LifeBuoy aria-hidden="true" />
                  Support
                </button>
                <div role="separator" className="-mx-1 my-1 h-px bg-border" />
                <form action={logoutAction}>
                  <button type="submit" role="menuitem" tabIndex={-1} className={ITEM}>
                    <LogOut aria-hidden="true" />
                    Log out
                  </button>
                </form>
              </div>
            ) : null}
          </div>
        ) : (
          <a className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground" href="/">
            Back to site
          </a>
        )}
      </div>
      {profile ? (
        <>
          <ProfileDialog open={dialog === "profile"} onClose={() => setDialog(null)} profile={profile} />
          <SupportDialog open={dialog === "support"} onClose={() => setDialog(null)} />
        </>
      ) : null}
    </header>
  )
}

function ProfileDialog({ open, onClose, profile }: { open: boolean; onClose: () => void; profile: Profile }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(profile.name)
  const [phone, setPhone] = useState(profile.phone)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()

  // Reset only when the dialog opens: a save refreshes the page, which passes a new profile
  // object, and that must not wipe the "updated" message.
  const latest = useRef(profile)
  latest.current = profile
  useEffect(() => {
    if (open) {
      setEditing(false)
      setName(latest.current.name)
      setPhone(latest.current.phone)
      setMsg(null)
    }
  }, [open])

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    start(async () => {
      const r = await updateProfileAction(profile.regId, name, phone)
      if (r.ok) {
        setEditing(false)
        setMsg({ ok: true, text: r.message ?? "Your details are updated." })
      } else setMsg({ ok: false, text: r.error })
    })
  }

  return (
    <Modal open={open} onClose={onClose} title="Profile" lead="Your contact details for this booking.">
      {editing ? (
        <form onSubmit={save} noValidate className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label htmlFor="pf-name" className={LABEL}>
              Full name
            </label>
            <input id="pf-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={INPUT} />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <label htmlFor="pf-email" className={LABEL}>
                Email address
              </label>
              <input id="pf-email" value={profile.email} readOnly aria-describedby="pf-email-hint" className={`${INPUT} bg-muted`} />
              <p id="pf-email-hint" className="text-sm text-muted-foreground">
                You log in with this email. To change it, contact us.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="pf-phone" className={LABEL}>
                Phone number
              </label>
              <div className="flex gap-2">
                <span className="flex h-11 items-center rounded-lg border bg-muted px-3 text-sm">+91</span>
                <input
                  id="pf-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  aria-describedby="pf-phone-hint"
                  className={INPUT}
                />
              </div>
              <p id="pf-phone-hint" className="text-sm text-muted-foreground">
                10-digit Indian mobile number.
              </p>
            </div>
          </div>
          {msg && !msg.ok ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {msg.text}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={pending} className={btn("primary", "h-11 px-5 text-base")}>
              {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              Save details
            </button>
            <button type="button" onClick={() => setEditing(false)} className={btn("outline", "h-11 px-5 text-base")}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-5">
          <dl className="flex flex-col divide-y rounded-lg border">
            {[
              ["Name", profile.name],
              ["Email", profile.email],
              ["Phone", `+91 ${profile.phone}`],
              ["City", profile.cityName],
            ].map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-4 p-4">
                <dt className="shrink-0 text-muted-foreground">{k}</dt>
                <dd className="text-right font-medium break-all">{v}</dd>
              </div>
            ))}
          </dl>
          {msg?.ok ? (
            <p role="status" className="rounded-lg bg-secondary px-4 py-3 font-medium">
              {msg.text}
            </p>
          ) : null}
          <button type="button" onClick={() => setEditing(true)} className={btn("outline", "h-11 w-fit px-5 text-base")}>
            Edit details
          </button>
        </div>
      )}
    </Modal>
  )
}

function SupportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Support" lead="Questions about your booking, a payment or the game? Reach the Turboride team.">
      <div className="flex flex-col gap-5">
        <dl className="flex flex-col divide-y rounded-lg border">
          <div className="flex items-baseline justify-between gap-4 p-4">
            <dt className="shrink-0 text-muted-foreground">Email</dt>
            <dd className="text-right font-medium break-all">
              <a className="underline underline-offset-4 hover:text-primary" href={`mailto:${CONTACT.email}`}>
                {CONTACT.email}
              </a>
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 p-4">
            <dt className="shrink-0 text-muted-foreground">Customer care</dt>
            <dd className="text-right font-medium">
              <a className="underline underline-offset-4 hover:text-primary" href={`tel:${CONTACT.phone}`}>
                {CONTACT.phoneLabel}
              </a>
            </dd>
          </div>
        </dl>
        <a
          className={btn("primary", "h-11 w-fit px-5 text-base")}
          href={`https://wa.me/${CONTACT.whatsapp}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Chat on WhatsApp
          <ExternalLink aria-hidden="true" data-icon="inline-end" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
        <p className="text-muted-foreground">
          Looking for a quick answer?{" "}
          <a className="font-medium text-foreground underline underline-offset-4 hover:text-primary" href="/#faq">
            Read the FAQ
          </a>
        </p>
      </div>
    </Modal>
  )
}
