"use client"

import { Check, Copy } from "lucide-react"
import { useState } from "react"

export function VoucherCode({ index, code }: { index: number; code: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <li className="flex items-center justify-between gap-4 rounded-lg bg-accent px-4 py-3 text-accent-foreground">
      <div className="flex min-w-0 flex-col">
        <p className="text-xs font-semibold tracking-wide uppercase">Voucher code {index + 1}</p>
        <p className="font-display text-3xl leading-tight font-extrabold tracking-wide break-all italic">{code}</p>
      </div>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
          } catch {
            setCopied(false)
          }
        }}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border bg-card px-3 text-sm font-medium hover:bg-muted"
      >
        {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
        {copied ? "Copied" : "Copy"}
        <span className="sr-only">voucher code {code}</span>
      </button>
    </li>
  )
}
