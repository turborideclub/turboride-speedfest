"use client"

import { ChevronDown, ChevronUp } from "lucide-react"
import { useId, useState } from "react"

export type FaqItem = { id: string; question: string; answer: string }

/** `bare` drops the card frame, for use inside another card (questions are then h4). */
export function FaqAccordion({ items, bare }: { items: FaqItem[]; bare?: boolean }) {
  const Heading = bare ? "h4" : "h3"
  const [open, setOpen] = useState<string | null>(null)
  const base = useId()
  return (
    <div className={bare ? "flex w-full flex-col" : "flex w-full flex-col rounded-xl border bg-card px-5 sm:px-6"}>
      {items.map((item) => {
        const expanded = open === item.id
        const btnId = `${base}-${item.id}-q`
        const panelId = `${base}-${item.id}-a`
        return (
          <div key={item.id} className="not-last:border-b">
            <Heading className="flex">
              <button
                type="button"
                id={btnId}
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => setOpen(expanded ? null : item.id)}
                className="group/accordion-trigger relative flex flex-1 items-start justify-between gap-4 rounded-lg border border-transparent py-4 text-left text-lg font-medium transition-all outline-none hover:underline focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {item.question}
                {expanded ? (
                  <ChevronUp className="pointer-events-none mt-1.5 ml-auto size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                ) : (
                  <ChevronDown className="pointer-events-none mt-1.5 ml-auto size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                )}
              </button>
            </Heading>
            <div id={panelId} role="region" aria-labelledby={btnId} hidden={!expanded} className="overflow-hidden">
              <p className="pb-4 text-base leading-relaxed text-pretty text-muted-foreground">{item.answer}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
