"use client"

import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

/** Re-checks the payment a few times while the gateway catches up. */
export function AutoRefresh({ everyMs = 4000, maxTries = 15 }: { everyMs?: number; maxTries?: number }) {
  const router = useRouter()
  const [tries, setTries] = useState(0)
  useEffect(() => {
    if (tries >= maxTries) return
    const t = setTimeout(() => {
      setTries((n) => n + 1)
      router.refresh()
    }, everyMs)
    return () => clearTimeout(t)
  }, [tries, everyMs, maxTries, router])
  return null
}
