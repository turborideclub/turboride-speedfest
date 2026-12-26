"use client"

import { useEffect } from "react"
import { trackPurchase, type TrackedItem } from "@/lib/analytics"

/** Reports a confirmed payment to Google Tag Manager. `id` is a masked id, never the reference. */
export function TrackPurchase({ id, value, items }: { id: string; value: number; items: TrackedItem[] }) {
  useEffect(() => {
    trackPurchase(id, value, items)
  }, [id, value, items])
  return null
}
