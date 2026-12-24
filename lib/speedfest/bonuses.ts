/** The timed bonuses for picking all 5 cars. Pure, safe to import on the client. */
import { CARS, carNames, inr } from "./catalog"
import { comboPackage, type ComboPackage } from "./pricing"

export const BONUS_MINUTES = 20
export const COMBO_NAME = "Supercar Combo Discount"
export const couponCode = (percent: number) => `COMBO${percent}`

export const REEL_VALUE = 5000
export const REEL_STYLES = [
  {
    id: "long",
    name: "Long reel",
    length: "Up to 45 seconds",
    samples: [{ id: "hR-0an7zSu4" }, { id: "Ojsig3Fk1CA", thumbnail: "/speedfest/reels/ojsig3fk1ca.jpg" }],
  },
  { id: "short", name: "Short reel", length: "Up to 30 seconds", samples: [{ id: "_ciFs8z0PrM" }, { id: "xVmYwQ7f5Gw" }] },
] as { id: string; name: string; length: string; samples: { id: string; thumbnail?: string }[] }[]

export const PASSENGER = { valuePerLap: 3000, maxCars: 2, minAge: 5 } as const

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`

/** "Long reel (sample 1)", or null for an unknown id. */
export function reelLabel(id: string): string | null {
  for (const s of REEL_STYLES) {
    const i = s.samples.findIndex((x) => x.id === id)
    if (i >= 0) return `${s.name} (sample ${i + 1})`
  }
  return null
}

/** What the buyer sent, cut down to what the package allows. */
export function cleanReels(ids: string[], pkg: ComboPackage): string[] {
  return Array.from(new Set(ids)).filter((id) => reelLabel(id)).slice(0, pkg.reels)
}
export function cleanPassengerCars(ids: string[]): string[] {
  return CARS.map((c) => c.id).filter((id) => ids.includes(id)).slice(0, PASSENGER.maxCars)
}

/** Adds or removes a choice. At the limit, nothing more can be added. */
export function toggleChoice(list: string[], id: string, max: number): string[] {
  if (list.includes(id)) return list.filter((x) => x !== id)
  return list.length >= max ? list : [...list, id]
}

const listFmt = new Intl.ListFormat("en", { style: "long", type: "conjunction" })

export function comboLine(percent: number, saved: number): string {
  return `${COMBO_NAME}: extra ${percent}% off, ${inr(saved)} saved`
}

function reelLine(pkg: ComboPackage, ids: string[]): string {
  const names = ids.map(reelLabel).filter((x): x is string => Boolean(x))
  const count = plural(pkg.reels, "Instagram reel")
  if (!names.length) return `${count} of your choice`
  const more = pkg.reels - names.length
  return `${count}: ${listFmt.format(names)}${more > 0 ? `, plus ${more} more of your choice` : ""}`
}

function passengerLine(pkg: ComboPackage, cars: string[]): string {
  if (!cars.length) return `Co-passenger laps in up to ${PASSENGER.maxCars} cars of your choice`
  return `${plural(pkg.passengerLaps, "co-passenger lap")}${cars.length > 1 ? " each" : ""} in the ${carNames(cars)}`
}

export type BookedBonuses = {
  laps: number
  hasBonuses: boolean
  comboPercent: number
  comboDiscount: number
  reelIds: string[]
  passengerCars: string[]
}

/** The bonuses on a booking, one line each. Used in the confirmation, the members area, the admin and the emails. */
export function bonusLines(b: BookedBonuses): string[] {
  const pkg = comboPackage(b.laps)
  return [
    ...(b.comboDiscount > 0 ? [comboLine(b.comboPercent, b.comboDiscount)] : []),
    ...(b.hasBonuses && pkg ? [reelLine(pkg, b.reelIds), passengerLine(pkg, b.passengerCars)] : []),
  ]
}
