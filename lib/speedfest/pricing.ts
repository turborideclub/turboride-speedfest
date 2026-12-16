/** Pure pricing maths, safe to import on the client. The server always re-computes. */

export type PriceConfig = { pricePerCar: number; discountPercent: number; preRegPerCar: number }

export type Quote = {
  carCount: number
  listPrice: number
  discount: number
  total: number
  preReg: number
  balance: number
}

/** Price for N cars. Pure: used on the server for charging and on the client for display. */
export function quote(carCount: number, cfg: PriceConfig): Quote {
  const n = Math.max(0, Math.floor(carCount))
  const discountPerCar = Math.round((cfg.pricePerCar * cfg.discountPercent) / 100)
  const listPrice = n * cfg.pricePerCar
  const discount = n * discountPerCar
  const total = listPrice - discount
  const preReg = Math.min(total, n * cfg.preRegPerCar)
  return { carCount: n, listPrice, discount, total, preReg, balance: Math.max(0, total - preReg) }
}
