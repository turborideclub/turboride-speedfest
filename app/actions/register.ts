"use server"

import { startBonusOffer } from "@/lib/speedfest/bonus-offer"
import { getOrigin } from "@/lib/speedfest/origin"
import { createPreRegistration, type PreRegInput, type PreRegResult } from "@/lib/speedfest/registrations"

/** Holds the seats and returns where to send the buyer to pay. Prices are computed on the server. */
export async function startPreRegistration(input: PreRegInput): Promise<PreRegResult> {
  try {
    return await createPreRegistration(input, await getOrigin())
  } catch (err) {
    console.error("[speedfest] startPreRegistration error:", err)
    return { ok: false, error: "Something went wrong. Please try again." }
  }
}

/** Starts the 20-minute bonuses for this browser, or returns null when it already had them today. */
export async function startBonusOfferAction(): Promise<{ token: string; msLeft: number } | null> {
  try {
    return await startBonusOffer()
  } catch (err) {
    console.error("[speedfest] startBonusOffer error:", err)
    return null
  }
}
