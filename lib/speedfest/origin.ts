import "server-only"
import { headers } from "next/headers"

/** Absolute origin of this deployment, for the payment callback URL. */
export async function getOrigin(): Promise<string> {
  const h = await headers()
  const host = h.get("x-forwarded-host") ?? h.get("host")
  if (host) {
    const local = host.startsWith("localhost") || host.startsWith("127.0.0.1")
    const proto = h.get("x-forwarded-proto") ?? (local ? "http" : "https")
    return `${proto}://${host}`
  }
  return process.env.NEXT_PUBLIC_SITE_URL || "https://speedfest.turboridesupercars.com"
}
