"use client"

import { Mail, MessageCircle, Phone } from "lucide-react"
import { useTransition } from "react"
import { markMessageAction } from "@/app/admin/actions"
import { btn } from "@/components/ui/btn"
import type { ContactMessage } from "@/lib/speedfest/admin/stats"
import { fmtDateTime } from "@/lib/speedfest/admin/format"
import { cn } from "@/lib/utils"

export function MessageList({ rows }: { rows: ContactMessage[] }) {
  const [pending, start] = useTransition()
  if (!rows.length) {
    return <p className="rounded-xl border bg-card p-6 text-muted-foreground">No messages yet.</p>
  }
  return (
    <ul className="flex flex-col gap-3" aria-busy={pending}>
      {rows.map((m) => (
        <li key={m.id} className={cn("flex flex-col gap-3 rounded-xl border bg-card p-5", !m.read && "border-primary/40")}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <p className="flex items-center gap-2 font-semibold">
                {!m.read ? <span className="size-2 rounded-full bg-primary" aria-label="Unread" /> : null}
                {m.name}
              </p>
              <p className="text-sm break-all text-muted-foreground">
                {m.email ?? `+91 ${m.mobile}`} · {fmtDateTime(m.createdAt)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {m.email ? (
                <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject ?? "Your Speedfest question"}`)}`} className={btn("outline", "h-9 px-3")}>
                  <Mail />
                  Reply
                </a>
              ) : (
                <>
                  <a href={`tel:+91${m.mobile}`} className={btn("outline", "h-9 px-3")}>
                    <Phone />
                    Call
                  </a>
                  <a href={`https://wa.me/91${m.mobile}`} target="_blank" rel="noreferrer" className={btn("outline", "h-9 px-3")}>
                    <MessageCircle />
                    WhatsApp
                  </a>
                </>
              )}
              <button
                type="button"
                disabled={pending}
                onClick={() => start(async () => void (await markMessageAction(m.id, !m.read)))}
                className={btn("ghost", "h-9 px-3")}
              >
                {m.read ? "Mark unread" : "Mark read"}
              </button>
            </div>
          </div>
          {m.subject ? <p className="font-medium break-words">{m.subject}</p> : null}
          <p className="leading-relaxed break-words whitespace-pre-wrap">{m.message}</p>
        </li>
      ))}
    </ul>
  )
}
