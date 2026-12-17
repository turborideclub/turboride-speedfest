import { cn } from "@/lib/utils"
import type { BookingStatus } from "@/lib/speedfest/admin/bookings"

export function PageHeader({ title, lead, action }: { title: string; lead: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl leading-none font-extrabold uppercase italic">{title}</h1>
        <p className="leading-relaxed text-muted-foreground">{lead}</p>
      </div>
      {action}
    </div>
  )
}

export function Card({
  title,
  lead,
  aside,
  className,
  children,
}: {
  title?: string
  lead?: React.ReactNode
  aside?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <section className={cn("flex flex-col gap-5 rounded-xl border bg-card p-5 sm:p-6", className)}>
      {title ? (
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-semibold">{title}</h2>
            {lead ? <p className="text-sm leading-relaxed text-muted-foreground">{lead}</p> : null}
          </div>
          {aside}
        </div>
      ) : null}
      {children}
    </section>
  )
}

const STATUS_STYLE: Record<BookingStatus, string> = {
  prereg: "bg-muted text-foreground",
  balance_due: "bg-band-primary text-primary",
  confirmed: "bg-accent text-accent-foreground",
  refunded: "border border-border bg-background text-muted-foreground",
  unpaid: "border border-dashed border-input bg-background text-muted-foreground",
}

export function StatusBadge({ status, label }: { status: BookingStatus; label: string }) {
  return (
    <span className={cn("inline-flex h-6 w-fit items-center rounded-full px-2.5 text-sm font-medium whitespace-nowrap", STATUS_STYLE[status])}>
      {label}
    </span>
  )
}

export function Pill({ children, tone = "muted" }: { children: React.ReactNode; tone?: "muted" | "accent" | "primary" | "outline" }) {
  const t = {
    muted: "bg-muted text-foreground",
    accent: "bg-accent text-accent-foreground",
    primary: "bg-band-primary text-primary",
    outline: "border border-border bg-background text-muted-foreground",
  }[tone]
  return <span className={cn("inline-flex h-6 w-fit items-center rounded-full px-2.5 text-sm font-medium whitespace-nowrap", t)}>{children}</span>
}

/** A switch styled like the prototype's, backed by a real checkbox. */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50",
        checked ? "bg-primary" : "bg-input",
      )}
    >
      <span
        className={cn(
          "pointer-events-none block size-4 rounded-full bg-background shadow transition-transform",
          checked ? "translate-x-[calc(100%-2px)]" : "translate-x-0",
        )}
      />
    </button>
  )
}

export function Notice({ tone, children }: { tone: "ok" | "error" | "info"; children: React.ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-lg px-3 py-2 text-sm leading-relaxed font-medium",
        tone === "ok" && "bg-band-neutral text-foreground",
        tone === "error" && "bg-band-primary text-destructive",
        tone === "info" && "bg-band-accent text-foreground",
      )}
    >
      {children}
    </p>
  )
}

export const CHECKBOX = "size-4 shrink-0 accent-[var(--primary)]"
export const SELECT =
  "h-11 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
