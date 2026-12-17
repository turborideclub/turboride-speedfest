/** One "just picked" alert on the public site. Built from real recent sign-ups only. */
export type SpotAlert = {
  id: string
  firstName: string
  carName: string
  cityName: string
  entriesLeft: number
  entriesPerCar: number
  /** Paid in the last 24 hours ("just picked"), otherwise "picked". */
  recent: boolean
}
