"use server"

import { refresh } from "next/cache"
import { redirect } from "next/navigation"
import { getMemberEmail, logoutMember, requestLoginCode, verifyLoginCode } from "@/lib/speedfest/members/auth"
import {
  bookDrive,
  startAddCars,
  startBalancePayment,
  updateMemberProfile,
} from "@/lib/speedfest/members/booking"
import { startFranchiseApplication, type FranchiseInput, type StartFranchiseResult } from "@/lib/speedfest/franchise"
import { getOrigin } from "@/lib/speedfest/origin"

export type LoginState = { step: "email" | "code"; email: string; error: string | null; notice: string | null }

/** Both login steps run through one form action, so the form works before the page has loaded its script. */
export async function loginAction(prev: LoginState, formData: FormData): Promise<LoginState> {
  const intent = String(formData.get("intent") ?? "")
  const email = String(formData.get("email") ?? prev.email ?? "")
  if (intent === "change") return { step: "email", email, error: null, notice: null }
  if (intent === "send" || intent === "resend") {
    const r = await requestLoginCode(email)
    if (!r.ok) return { step: intent === "resend" ? "code" : "email", email, error: r.error, notice: null }
    return { step: "code", email: r.email, error: null, notice: intent === "resend" ? "A new code is on its way." : null }
  }
  if (intent === "verify") {
    const r = await verifyLoginCode(email, String(formData.get("code") ?? ""))
    if (!r.ok) return { step: "code", email, error: r.error, notice: null }
    const next = String(formData.get("next") ?? "")
    redirect(next.startsWith("/members") ? next : "/members")
  }
  return { ...prev, error: "Something went wrong. Please try again." }
}

export async function logoutAction(): Promise<void> {
  await logoutMember()
  redirect("/members")
}

type Result = { ok: true; message?: string; redirectUrl?: string } | { ok: false; error: string }

const SIGNED_OUT: Result = { ok: false, error: "Your session has ended. Log in again." }

export async function payBalanceAction(regId: string): Promise<Result> {
  const email = await getMemberEmail()
  if (!email) return SIGNED_OUT
  return startBalancePayment(email, String(regId), await getOrigin())
}

export async function addCarsAction(regId: string, cars: string[]): Promise<Result> {
  const email = await getMemberEmail()
  if (!email) return SIGNED_OUT
  return startAddCars(email, String(regId), Array.isArray(cars) ? cars.map(String) : [], await getOrigin())
}

export async function bookDriveAction(regId: string, carId: string, date: string, slotStart: number): Promise<Result> {
  const email = await getMemberEmail()
  if (!email) return SIGNED_OUT
  const r = await bookDrive(email, String(regId), String(carId), String(date), Number(slotStart))
  if (r.ok) refresh()
  return r
}

export async function updateProfileAction(regId: string, name: string, phone: string): Promise<Result> {
  const email = await getMemberEmail()
  if (!email) return SIGNED_OUT
  const r = await updateMemberProfile(email, String(regId), { name: String(name), phone: String(phone) })
  if (r.ok) refresh()
  return r
}

export async function applyFranchiseAction(input: FranchiseInput): Promise<StartFranchiseResult> {
  const email = await getMemberEmail()
  if (!email) return { ok: false, error: "Your session has ended. Log in again." }
  const s = (v: unknown) => String(v ?? "")
  try {
    return await startFranchiseApplication(
      email,
      {
        name: s(input?.name),
        email: s(input?.email),
        phone: s(input?.phone),
        city: s(input?.city),
        area: s(input?.area),
        background: s(input?.background),
        funding: s(input?.funding),
        timeline: s(input?.timeline),
        site: s(input?.site),
        siteTenure: s(input?.siteTenure),
        willHelp: input?.willHelp === true,
      },
      await getOrigin(),
    )
  } catch (err) {
    console.error("[speedfest] franchise apply failed:", err)
    return { ok: false, error: "Something went wrong. Please try again." }
  }
}
