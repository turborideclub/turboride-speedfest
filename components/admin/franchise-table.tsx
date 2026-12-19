"use client"

import { useMemo, useState, useTransition } from "react"
import { decideFranchiseAction } from "@/app/admin/actions"
import { btn, INPUT, LABEL } from "@/components/ui/btn"
import { Modal } from "@/components/ui/modal"
import { fmtDate, fmtDateTime } from "@/lib/speedfest/admin/format"
import { getCity, inr } from "@/lib/speedfest/catalog"
import {
  FRANCHISE,
  FUNDING,
  STATUS_LABEL,
  answers,
  optionLabel,
  siteLabel,
  type FranchiseApplication,
  type FranchiseStatus,
} from "@/lib/speedfest/franchise-catalog"
import { cn } from "@/lib/utils"
import { Notice, SELECT } from "./ui"

type Opt = { id: string; name: string }

const STATUS_TONE: Record<FranchiseStatus, string> = {
  pending: "bg-accent text-accent-foreground",
  approved: "bg-muted text-foreground",
  rejected: "bg-band-primary text-destructive",
}

function Badge({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("inline-flex h-6 w-fit items-center rounded-full px-2.5 text-sm font-medium whitespace-nowrap", className)}>{children}</span>
}

export function FranchiseTable({ rows, cities }: { rows: FranchiseApplication[]; cities: Opt[] }) {
  const [q, setQ] = useState("")
  const [city, setCity] = useState("")
  const [status, setStatus] = useState("")
  const [openId, setOpenId] = useState<string | null>(null)

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase()
    return rows.filter(
      (a) =>
        (!city || a.cityId === city) &&
        (!status || a.status === status) &&
        (!t || [a.name, a.email, a.phone, a.id].some((x) => x.toLowerCase().includes(t))),
    )
  }, [rows, q, city, status])
  const open = rows.find((a) => a.id === openId) ?? null

  return (
    <>
      <div role="search" className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-2 sm:col-span-2">
          <label htmlFor="fr-q" className={LABEL}>
            Search
          </label>
          <input id="fr-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email, mobile or reference" className={INPUT} />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="fr-city" className={LABEL}>
            City
          </label>
          <select id="fr-city" value={city} onChange={(e) => setCity(e.target.value)} className={SELECT}>
            <option value="">All cities</option>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="fr-status" className={LABEL}>
            Status
          </label>
          <select id="fr-status" value={status} onChange={(e) => setStatus(e.target.value)} className={SELECT}>
            <option value="">All statuses</option>
            {(Object.keys(STATUS_LABEL) as FranchiseStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[1000px] text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="px-4 py-3 font-medium">Reference</th>
              <th className="px-4 py-3 font-medium">Applicant</th>
              <th className="px-4 py-3 font-medium">City and area</th>
              <th className="px-4 py-3 font-medium">Can pay {inr(FRANCHISE.fee)}</th>
              <th className="px-4 py-3 font-medium">Site</th>
              <th className="px-4 py-3 font-medium">EOI fee</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Applied on</th>
              <th className="px-4 py-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.length ? (
              shown.map((a) => (
                <tr key={a.id} className="border-b last:border-0">
                  <td className="px-4 py-3 font-medium whitespace-nowrap">{a.id}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{a.name}</p>
                    <p className="text-muted-foreground">{a.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p>{getCity(a.cityId)?.name ?? a.cityId}</p>
                    <p className="text-muted-foreground">{a.area}</p>
                  </td>
                  <td className="max-w-40 px-4 py-3">{optionLabel(FUNDING, a.funding)}</td>
                  <td className="max-w-40 px-4 py-3">{siteLabel(a.site, a.siteTenure)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-1">
                      <span className="tabular-nums">{inr(a.eoiAmount)}</span>
                      <Badge className={a.status === "rejected" ? "border bg-background text-muted-foreground" : "bg-muted"}>
                        {a.status === "rejected" ? "To refund" : "Paid"}
                      </Badge>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge className={STATUS_TONE[a.status]}>{STATUS_LABEL[a.status]}</Badge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{fmtDateTime(a.appliedOn)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setOpenId(a.id)}
                      className={btn(a.status === "pending" ? "primary" : "outline", "h-9 px-3")}
                    >
                      {a.status === "pending" ? "Review" : "View"}
                      <span className="sr-only">
                        {" "}
                        application {a.id}, {a.name}
                      </span>
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-muted-foreground">
                  {rows.length ? "No applications match these filters." : "No franchise applications yet. They show here once the EOI fee is paid."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted-foreground">
        Showing {shown.length} of {rows.length}
      </p>
      <ReviewDialog key={open?.id ?? "none"} application={open} onClose={() => setOpenId(null)} />
    </>
  )
}

function ReviewDialog({ application: a, onClose }: { application: FranchiseApplication | null; onClose: () => void }) {
  const [confirmReject, setConfirmReject] = useState(false)
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null)
  const [pending, start] = useTransition()
  if (!a) return <Modal open={false} onClose={onClose} title="">{null}</Modal>
  const eoi = inr(a.eoiAmount)
  const balance = inr(FRANCHISE.fee - a.eoiAmount)
  const decide = (d: "approved" | "rejected") =>
    start(async () => {
      setMsg(null)
      const r = await decideFranchiseAction(a.id, d).catch(() => ({ ok: false as const, error: "Something went wrong. Please try again." }))
      setConfirmReject(false)
      setMsg(r.ok ? { tone: "ok", text: r.message } : { tone: "error", text: r.error })
    })

  const payments =
    a.status === "rejected"
      ? [{ title: "EOI fee", badge: "Refund", amount: a.eoiAmount, detail: `Paid on ${fmtDate(a.appliedOn)}. Rejected on ${a.decidedOn ? fmtDate(a.decidedOn) : "-"}: refund it in the Razorpay dashboard.` }]
      : [
          { title: "EOI fee", badge: "Paid", amount: a.eoiAmount, detail: `Paid on ${fmtDate(a.appliedOn)}.` },
          {
            title: "Balance",
            badge: a.status === "approved" ? "Due now" : "Upcoming",
            amount: FRANCHISE.fee - a.eoiAmount,
            detail:
              a.status === "approved"
                ? `Due now, collected offline. Approved on ${a.decidedOn ? fmtDate(a.decidedOn) : "-"}.`
                : "Due only if the application is approved.",
          },
        ]

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={
        <span className="flex flex-wrap items-center gap-2">
          {a.name}
          <Badge className={STATUS_TONE[a.status]}>{STATUS_LABEL[a.status]}</Badge>
        </span>
      }
      lead={`${a.id} · ${getCity(a.cityId)?.name ?? a.cityId} · Applied ${fmtDateTime(a.appliedOn)}`}
    >
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <dt className="text-muted-foreground">Email</dt>
          <dd>
            <a href={`mailto:${a.email}`} className="font-medium break-all underline-offset-4 hover:underline">
              {a.email}
            </a>
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-muted-foreground">Mobile</dt>
          <dd>
            <a href={`tel:+91${a.phone}`} className="font-medium underline-offset-4 hover:underline">
              +91 {a.phone}
            </a>
          </dd>
        </div>
      </dl>
      <div className="flex flex-col gap-3">
        <h3 className="font-semibold">Answers</h3>
        <dl className="flex flex-col gap-3 rounded-lg border p-4 text-sm">
          {answers(a).map((x) => (
            <div key={x.label} className="flex flex-col gap-0.5">
              <dt className="text-muted-foreground">{x.label}</dt>
              <dd className="font-medium break-words whitespace-pre-line">{x.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="flex flex-col gap-3">
        <h3 className="font-semibold">Payments</h3>
        <ul className="flex flex-col rounded-lg border text-sm">
          {payments.map((p) => (
            <li key={p.title} className="flex items-start justify-between gap-4 p-4 not-last:border-b">
              <div className="flex flex-col gap-1">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {p.title}
                  <Badge className="bg-muted">{p.badge}</Badge>
                </p>
                <p className="text-muted-foreground">{p.detail}</p>
              </div>
              <p className="font-semibold tabular-nums">{inr(p.amount)}</p>
            </li>
          ))}
        </ul>
      </div>
      {a.status === "pending" ? (
        <div className="flex flex-col gap-3 border-t pt-5">
          {confirmReject ? (
            <div className="flex flex-col gap-3 rounded-lg border bg-band-primary p-4">
              <p className="font-medium">
                Reject the application from {a.name}? We email them that the EOI fee of {eoi} is refunded. Refund it in the Razorpay dashboard.
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={pending} onClick={() => decide("rejected")} className={btn("primary", "h-11 px-5")}>
                  {pending ? "Rejecting…" : `Yes, reject and refund ${eoi}`}
                </button>
                <button type="button" disabled={pending} onClick={() => setConfirmReject(false)} className={btn("outline", "h-11 px-5")}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={pending} onClick={() => decide("approved")} className={btn("primary", "h-11 px-5")}>
                  {pending ? "Saving…" : "Approve"}
                </button>
                <button type="button" disabled={pending} onClick={() => setConfirmReject(true)} className={btn("outline", "h-11 px-5")}>
                  Reject
                </button>
              </div>
              <p className="text-sm text-muted-foreground">
                Approve: the applicant pays the balance of {balance}. Reject: the EOI fee of {eoi} is refunded.
              </p>
            </>
          )}
        </div>
      ) : null}
      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
      <button type="button" onClick={onClose} className={btn("outline", "h-11 self-start px-5")}>
        Close
      </button>
    </Modal>
  )
}
