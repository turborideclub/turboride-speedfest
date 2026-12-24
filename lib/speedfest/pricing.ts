/** Pure pricing maths, safe to import on the client. The server always re-computes. */
import { CARS, DRIVE } from "./catalog"

export type PriceConfig = {
  pricePerCar: number
  discountPercent: number
  preRegPerCar: number
  /** Second payment, when the city fills: percent of the discounted total. */
  secondPercent: number
  /** Extra discount on all 5 cars, with the coupon. */
  comboDiscountPercent: number
}

/** The combo packages for all 5 cars. The price per car follows the laps (5 laps = the normal price). */
export const COMBO_PACKAGES = [
  { laps: 2, label: "Most popular", reels: 1, pilotLaps: 1, passengerLaps: 1 },
  { laps: 5, label: "Best value", reels: 2, pilotLaps: 3, passengerLaps: 2 },
] as const
export type ComboPackage = (typeof COMBO_PACKAGES)[number]
export const DEFAULT_COMBO_LAPS = 2

export function comboPackage(laps: number): ComboPackage | undefined {
  return COMBO_PACKAGES.find((p) => p.laps === laps)
}

export type QuoteOptions = {
  /** Laps per car: only the combo packages change it. */
  laps?: number
  /** The Supercar Combo Discount coupon is applied (all 5 cars only). */
  combo?: boolean
  /** All 5 cars: pay the pre-registration for one car today instead of five. */
  payForOne?: boolean
}

export type Quote = {
  carCount: number
  laps: number
  /** List price and Early Bird Discount per car, for these laps. */
  pricePerCar: number
  discountPerCar: number
  listPrice: number
  discount: number
  /** After the Early Bird Discount, before the combo discount. */
  earlyBirdPrice: number
  comboDiscount: number
  total: number
  /** Paid today. */
  preReg: number
  /** Due when the city fills. */
  second: number
  /** Due on event day. */
  eventDay: number
  gameCodes: number
}

/** Splits a total into the three payments. */
export function splitPayments(total: number, preRegWanted: number, secondPercent: number) {
  const preReg = Math.min(total, preRegWanted)
  const second = Math.min(total - preReg, Math.round((total * secondPercent) / 100))
  return { preReg, second, eventDay: total - preReg - second }
}

/** Price for N cars. Pure: used on the server for charging and on the client for display. */
export function quote(carCount: number, cfg: PriceConfig, opts: QuoteOptions = {}): Quote {
  const n = Math.max(0, Math.floor(carCount))
  const allCars = n === CARS.length
  const laps = allCars && opts.laps && comboPackage(opts.laps) ? opts.laps : DRIVE.lapsPerCar
  const pricePerCar = Math.round((cfg.pricePerCar * laps) / DRIVE.lapsPerCar)
  const discountPerCar = Math.round((pricePerCar * cfg.discountPercent) / 100)
  const listPrice = n * pricePerCar
  const discount = n * discountPerCar
  const earlyBirdPrice = listPrice - discount
  const comboDiscount = allCars && opts.combo ? Math.round((earlyBirdPrice * cfg.comboDiscountPercent) / 100) : 0
  const total = earlyBirdPrice - comboDiscount
  const paidCars = allCars && opts.payForOne ? 1 : n
  return {
    carCount: n,
    laps,
    pricePerCar,
    discountPerCar,
    listPrice,
    discount,
    earlyBirdPrice,
    comboDiscount,
    total,
    ...splitPayments(total, paidCars * cfg.preRegPerCar, cfg.secondPercent),
    gameCodes: paidCars,
  }
}
