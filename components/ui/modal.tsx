"use client"

import { X } from "lucide-react"
import { useEffect, useRef } from "react"

/** A native <dialog>: focus trap, Escape and the backdrop come for free. */
export function Modal({
  open,
  onClose,
  title,
  lead,
  children,
  wide,
}: {
  open: boolean
  onClose: () => void
  title: React.ReactNode
  lead?: React.ReactNode
  children: React.ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      className={`m-auto max-h-[92svh] w-[calc(100%-2rem)] overflow-y-auto rounded-xl border bg-card p-0 text-card-foreground shadow-xl backdrop:bg-foreground/40 ${wide ? "max-w-2xl" : "max-w-lg"}`}
    >
      {open ? (
        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="text-xl font-semibold">{title}</h2>
              {lead ? <p className="text-sm leading-relaxed text-muted-foreground">{lead}</p> : null}
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="-m-1 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
              <X className="size-5" />
            </button>
          </div>
          {children}
        </div>
      ) : null}
    </dialog>
  )
}
