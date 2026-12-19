"use client"

import { useRef, useState, useTransition } from "react"
import {
  restoreTemplateAction,
  saveTemplateAction,
  sendBulkAction,
  testBulkAction,
  testTemplateAction,
} from "@/app/admin/actions"
import { btn, INPUT, LABEL } from "@/components/ui/btn"
import type { BulkRow } from "@/lib/speedfest/emails/admin"
import type { TemplateState } from "@/lib/speedfest/emails/send"
import {
  BULK_AUDIENCES,
  BULK_PLACEHOLDERS,
  GROUPS,
  PLACEHOLDER_LABEL,
  fillPlaceholders,
  type BulkAudience,
  type PlaceholderKey,
  type Vars,
} from "@/lib/speedfest/emails/templates"
import { fmtDateTime } from "@/lib/speedfest/admin/format"
import { cn } from "@/lib/utils"
import { Card, CHECKBOX, Notice, Switch } from "./ui"

type Opt = { id: string; name: string }
type Msg = { tone: "ok" | "error"; text: string } | null
type Draft = { enabled: boolean; subject: string; body: string; delayDays: number | null }

const fail = { ok: false as const, error: "Something went wrong. Please try again." }

export function EmailAutomation({
  initialTab,
  templates,
  samples,
  from,
  counts,
  cities,
  bulk,
}: {
  initialTab: "automated" | "bulk"
  templates: TemplateState[]
  samples: Vars
  from: string
  counts: Record<BulkAudience, Record<string, number>>
  cities: Opt[]
  bulk: BulkRow[]
}) {
  const [tab, setTab] = useState(initialTab)
  const tabs = [
    { id: "automated" as const, label: "Automated emails" },
    { id: "bulk" as const, label: "Bulk email" },
  ]
  return (
    <div className="flex flex-col gap-6">
      <div role="tablist" aria-label="Email automation" className="flex w-fit gap-1 rounded-lg bg-muted p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => {
              setTab(t.id)
              window.history.replaceState(null, "", t.id === "bulk" ? "/admin/emails?tab=bulk" : "/admin/emails")
            }}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              tab === t.id ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "automated" ? (
          <Automated templates={templates} samples={samples} from={from} />
        ) : (
          <Bulk counts={counts} cities={cities} samples={samples} from={from} history={bulk} />
        )}
      </div>
    </div>
  )
}

function useInsertAtCursor(value: string, set: (v: string) => void) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const insert = (text: string) => {
    const el = ref.current
    const start = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? value.length
    set(value.slice(0, start) + text + value.slice(end))
    requestAnimationFrame(() => {
      if (!el) return
      el.focus()
      el.setSelectionRange(start + text.length, start + text.length)
    })
  }
  return { ref, insert }
}

function Placeholders({ keys, onPick, who }: { keys: PlaceholderKey[]; onPick: (k: PlaceholderKey) => void; who: string }) {
  return (
    <div className="flex flex-col gap-2">
      <p className={LABEL}>Placeholders</p>
      <p className="text-sm text-muted-foreground">Each one is swapped for the {who}&apos;s details. Click one to add it at the cursor in the body.</p>
      <ul className="flex flex-wrap gap-2">
        {keys.map((k) => (
          <li key={k}>
            <button type="button" onClick={() => onPick(k)} className={btn("outline", "h-auto gap-2 px-3 py-1.5 text-sm")}>
              <span className="font-semibold">{`{{${k}}}`}</span>
              <span className="text-muted-foreground">{PLACEHOLDER_LABEL[k]}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Preview({ from, to, subject, body }: { from: string; to: string; subject: string; body: string }) {
  return (
    <Card title="Preview" lead="Sample details stand in for the placeholders.">
      <div className="overflow-hidden rounded-lg border">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 border-b bg-muted px-4 py-3 text-sm">
          <dt className="text-muted-foreground">From</dt>
          <dd className="break-all">{from}</dd>
          <dt className="text-muted-foreground">To</dt>
          <dd className="break-all">{to}</dd>
          <dt className="text-muted-foreground">Subject</dt>
          <dd className="text-base font-semibold break-words">{subject || "No subject yet"}</dd>
        </dl>
        <p className="px-4 py-4 leading-relaxed break-words whitespace-pre-wrap">{body || "No body yet"}</p>
      </div>
    </Card>
  )
}

function Automated({ templates, samples, from }: { templates: TemplateState[]; samples: Vars; from: string }) {
  const [id, setId] = useState(templates[0]?.id)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [msg, setMsg] = useState<Msg>(null)
  const [pending, start] = useTransition()
  const t = templates.find((x) => x.id === id) ?? templates[0]
  const saved: Draft = { enabled: t.enabled, subject: t.subject, body: t.body, delayDays: t.delayDays }
  const d = drafts[t.id] ?? saved
  const setD = (patch: Partial<Draft>) => setDrafts((all) => ({ ...all, [t.id]: { ...d, ...patch } }))
  const dirty = d.enabled !== saved.enabled || d.subject !== saved.subject || d.body !== saved.body || d.delayDays !== saved.delayDays
  const atDefault = d.subject === t.defaultSubject && d.body === t.defaultBody && d.delayDays === t.defaultDelayDays
  const { ref, insert } = useInsertAtCursor(d.body, (body) => setD({ body }))

  const run = (fn: () => Promise<{ ok: true; message: string } | { ok: false; error: string }>, after?: () => void) =>
    start(async () => {
      setMsg(null)
      const r = await fn().catch(() => fail)
      if (r.ok) after?.()
      setMsg(r.ok ? { tone: "ok", text: r.message } : { tone: "error", text: r.error })
    })

  return (
    <div className="grid gap-6 lg:grid-cols-[17rem_1fr] lg:items-start">
      <nav aria-label="Automated emails" className="flex flex-col gap-4 rounded-xl border bg-card p-3">
        {GROUPS.map((g) => (
          <div key={g} className="flex flex-col gap-1">
            <p className="px-2 pt-1 text-sm font-semibold text-muted-foreground">{g}</p>
            {templates
              .filter((x) => x.group === g)
              .map((x) => (
                <button
                  key={x.id}
                  type="button"
                  aria-current={x.id === t.id ? "true" : undefined}
                  onClick={() => {
                    setId(x.id)
                    setMsg(null)
                  }}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-base",
                    x.id === t.id ? "bg-muted font-semibold" : "hover:bg-muted/60",
                  )}
                >
                  {x.name}
                  {!x.enabled ? <span className="text-xs font-medium text-muted-foreground">Off</span> : null}
                </button>
              ))}
          </div>
        ))}
      </nav>

      <div className="flex min-w-0 flex-col gap-6">
        <Card title={t.name} lead={t.trigger}>
          <p className="text-sm">
            <span className="text-muted-foreground">Sent to: </span>
            <span className="font-medium">{t.sentTo}</span>
          </p>
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <p className="font-medium">Send this email</p>
              <p className="text-sm text-muted-foreground">
                {t.required ? "Always on: members need this code to log in." : "Turn off to stop sending it to customers."}
              </p>
            </div>
            <Switch checked={d.enabled} disabled={t.required} onChange={(v) => setD({ enabled: v })} label={`Send the ${t.name} email`} />
          </div>
          {t.delay ? (
            <div className="flex flex-col gap-2">
              <label htmlFor="et-delay" className={LABEL}>
                {t.delay.label}
              </label>
              <input
                id="et-delay"
                type="number"
                inputMode="numeric"
                min={0}
                max={60}
                value={d.delayDays ?? ""}
                onChange={(e) => setD({ delayDays: e.target.value === "" ? null : Number(e.target.value) })}
                className={cn(INPUT, "w-32")}
              />
            </div>
          ) : null}
          <div className="flex flex-col gap-2">
            <label htmlFor="et-subject" className={LABEL}>
              Subject
            </label>
            <input id="et-subject" value={d.subject} maxLength={200} onChange={(e) => setD({ subject: e.target.value })} className={INPUT} />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="et-body" className={LABEL}>
              Body
            </label>
            <textarea
              id="et-body"
              ref={ref}
              rows={16}
              value={d.body}
              onChange={(e) => setD({ body: e.target.value })}
              className={cn(INPUT, "h-auto py-2 leading-relaxed")}
            />
          </div>
          <Placeholders keys={t.placeholders} onPick={(k) => insert(`{{${k}}}`)} who="customer" />
          {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending || !dirty}
              onClick={() => run(() => saveTemplateAction(t.id, d), () => setDrafts((all) => ({ ...all, [t.id]: d })))}
              className={btn("primary", "h-11 px-5")}
            >
              {pending ? "Working…" : "Save email"}
            </button>
            <button
              type="button"
              disabled={pending || atDefault}
              onClick={() =>
                run(
                  () => restoreTemplateAction(t.id),
                  () => setDrafts((all) => ({ ...all, [t.id]: { ...d, subject: t.defaultSubject, body: t.defaultBody, delayDays: t.defaultDelayDays } })),
                )
              }
              className={btn("outline", "h-11 px-5")}
            >
              Restore default copy
            </button>
            <button type="button" disabled={pending} onClick={() => run(() => testTemplateAction(t.id, d.subject, d.body))} className={btn("ghost", "h-11 px-5")}>
              Send test email
            </button>
          </div>
          {dirty ? <p className="text-sm text-muted-foreground">You have unsaved changes.</p> : null}
        </Card>
        <Preview
          from={from}
          to={t.previewTo}
          subject={fillPlaceholders(d.subject, samples).replace(/\s+/g, " ").trim()}
          body={fillPlaceholders(d.body, samples)}
        />
      </div>
    </div>
  )
}

function Bulk({
  counts,
  cities,
  samples,
  from,
  history,
}: {
  counts: Record<BulkAudience, Record<string, number>>
  cities: Opt[]
  samples: Vars
  from: string
  history: BulkRow[]
}) {
  const [audience, setAudience] = useState<BulkAudience>("all")
  const [picked, setPicked] = useState<string[]>(cities.map((c) => c.id))
  const [subject, setSubject] = useState("")
  const [body, setBody] = useState("")
  const [confirming, setConfirming] = useState(false)
  const [msg, setMsg] = useState<Msg>(null)
  const [pending, start] = useTransition()
  const { ref, insert } = useInsertAtCursor(body, setBody)

  const total = (a: BulkAudience) => Object.values(counts[a]).reduce((n, x) => n + x, 0)
  const n = picked.reduce((s, c) => s + (counts[audience][c] ?? 0), 0)
  const label = BULK_AUDIENCES.find((a) => a.id === audience)!.label
  const where = picked.length === cities.length ? "all cities" : `${picked.length} cit${picked.length === 1 ? "y" : "ies"}`
  const input = { subject, body, audience, cities: picked }

  const run = (fn: () => Promise<{ ok: true; message: string } | { ok: false; error: string }>, done?: () => void) =>
    start(async () => {
      setMsg(null)
      const r = await fn().catch(() => fail)
      setConfirming(false)
      if (r.ok) done?.()
      setMsg(r.ok ? { tone: "ok", text: r.message } : { tone: "error", text: r.error })
    })

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
        <Card title="Write a bulk email" lead="A one-off email to a group of members. It is sent once, straight away.">
          <fieldset className="flex flex-col gap-2">
            <legend className={cn(LABEL, "mb-2")}>Send to</legend>
            {BULK_AUDIENCES.map((a) => (
              <label
                key={a.id}
                className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-checked:border-primary has-checked:bg-band-primary"
              >
                <input
                  type="radio"
                  name="bulk-audience"
                  checked={audience === a.id}
                  onChange={() => setAudience(a.id)}
                  className="mt-1 size-4 accent-[var(--primary)]"
                />
                <span className="flex flex-1 flex-col gap-0.5">
                  <span className="font-medium">{a.label}</span>
                  <span className="text-sm text-muted-foreground">{a.detail}</span>
                </span>
                <span className="text-sm whitespace-nowrap text-muted-foreground">{total(a.id)} members</span>
              </label>
            ))}
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className={cn(LABEL, "mb-2")}>In these cities</legend>
            <div className="flex gap-3 text-sm">
              <button type="button" onClick={() => setPicked(cities.map((c) => c.id))} className="font-medium text-primary hover:underline">
                Select all cities
              </button>
              <button type="button" onClick={() => setPicked([])} className="font-medium text-primary hover:underline">
                Clear
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {cities.map((c) => (
                <label key={c.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={picked.includes(c.id)}
                      onChange={(e) => setPicked(e.target.checked ? [...picked, c.id] : picked.filter((x) => x !== c.id))}
                      className={CHECKBOX}
                    />
                    {c.name}
                  </span>
                  <span className="text-sm text-muted-foreground tabular-nums">{counts[audience][c.id] ?? 0}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-col gap-2">
            <label htmlFor="bk-subject" className={LABEL}>
              Subject
            </label>
            <input id="bk-subject" value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} className={INPUT} />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="bk-body" className={LABEL}>
              Body
            </label>
            <textarea id="bk-body" ref={ref} rows={10} value={body} onChange={(e) => setBody(e.target.value)} className={cn(INPUT, "h-auto py-2 leading-relaxed")} />
          </div>
          <Placeholders keys={BULK_PLACEHOLDERS} onPick={(k) => insert(`{{${k}}}`)} who="member" />
          <p className="font-medium">
            This email goes to {n} member{n === 1 ? "" : "s"} in {where}.
          </p>
          {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
          {confirming ? (
            <div className="flex flex-col gap-3 rounded-lg border bg-band-primary p-4">
              <p className="font-medium">
                Send &quot;{subject}&quot; to {n} member{n === 1 ? "" : "s"} now? This cannot be undone.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    run(
                      () => sendBulkAction(input),
                      () => {
                        setSubject("")
                        setBody("")
                      },
                    )
                  }
                  className={btn("primary", "h-11 px-5")}
                >
                  {pending ? "Sending…" : `Yes, send to ${n}`}
                </button>
                <button type="button" disabled={pending} onClick={() => setConfirming(false)} className={btn("outline", "h-11 px-5")}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={pending || !n || !subject.trim() || !body.trim()}
                onClick={() => {
                  setMsg(null)
                  setConfirming(true)
                }}
                className={btn("primary", "h-11 px-5")}
              >
                Send to {n} member{n === 1 ? "" : "s"}
              </button>
              <button type="button" disabled={pending} onClick={() => run(() => testBulkAction(input))} className={btn("ghost", "h-11 px-5")}>
                Send test email
              </button>
            </div>
          )}
        </Card>
        <Preview
          from={from}
          to={`${n} member${n === 1 ? "" : "s"} · ${label}`}
          subject={fillPlaceholders(subject, samples).replace(/\s+/g, " ").trim()}
          body={fillPlaceholders(body, samples)}
        />
      </div>

      <Card title="Sent bulk emails" lead="The bulk emails sent from here, newest first.">
        {history.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="py-2 pr-4 font-medium">Sent on</th>
                  <th className="py-2 pr-4 font-medium">Subject</th>
                  <th className="py-2 pr-4 font-medium">To</th>
                  <th className="py-2 text-right font-medium">Delivered</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id} className="border-b last:border-0">
                    <td className="py-2 pr-4 whitespace-nowrap text-muted-foreground">{fmtDateTime(h.createdAt)}</td>
                    <td className="py-2 pr-4 font-medium">{h.subject}</td>
                    <td className="py-2 pr-4">
                      {BULK_AUDIENCES.find((a) => a.id === h.audience)?.label} ·{" "}
                      {h.cities.length === cities.length ? "All cities" : h.cities.map((c) => cities.find((x) => x.id === c)?.name ?? c).join(", ")}
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {h.sent} of {h.recipients}
                      {h.failed ? <span className="text-destructive"> · {h.failed} failed</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No bulk emails sent yet.</p>
        )}
      </Card>
    </div>
  )
}
