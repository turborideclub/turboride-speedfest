/** Fixed Speedfest catalogue: cars, cities and the drive format. Prices live in config.ts. */

export type Car = {
  id: string
  name: string
  brand: string
  model: string
  engine: string
  image: string
  studioImage: string
  specs: { zeroToHundredSec: number; topSpeedKmh: number; powerHp: number; valueInr: number }
}

export type City = { id: string; name: string; code: string; region: string }

export const DRIVE = { lapsPerCar: 5, lapKm: 1, pilotLaps: 3, sessionMinutes: 30 } as const
export const KM_PER_CAR = DRIVE.lapsPerCar * DRIVE.lapKm

export const CARS: Car[] = [
  {
    id: "porsche-911",
    name: "Porsche 911",
    brand: "Porsche",
    model: "911",
    engine: "Rear-engined flat-six",
    image: "/speedfest/porsche-911.png",
    studioImage: "/speedfest/studio/porsche-911.png",
    specs: { zeroToHundredSec: 3.7, topSpeedKmh: 308, powerHp: 450, valueInr: 2e7 },
  },
  {
    id: "lamborghini-huracan",
    name: "Lamborghini Huracán",
    brand: "Lamborghini",
    model: "Huracán",
    engine: "Naturally aspirated V10",
    image: "/speedfest/lamborghini-huracan.png",
    studioImage: "/speedfest/studio/lamborghini-huracan.png",
    specs: { zeroToHundredSec: 3.2, topSpeedKmh: 325, powerHp: 610, valueInr: 35e6 },
  },
  {
    id: "ferrari-488",
    name: "Ferrari 488",
    brand: "Ferrari",
    model: "488",
    engine: "Twin-turbo V8",
    image: "/speedfest/ferrari-488.png",
    studioImage: "/speedfest/studio/ferrari-488.png",
    specs: { zeroToHundredSec: 3, topSpeedKmh: 330, powerHp: 670, valueInr: 39e6 },
  },
  {
    id: "mclaren-gt",
    name: "McLaren GT",
    brand: "McLaren",
    model: "GT",
    engine: "Twin-turbo V8 grand tourer",
    image: "/speedfest/mclaren-gt.png",
    studioImage: "/speedfest/studio/mclaren-gt.png",
    specs: { zeroToHundredSec: 3.2, topSpeedKmh: 326, powerHp: 620, valueInr: 37e6 },
  },
  {
    id: "mustang-gt",
    name: "Mustang GT",
    brand: "Ford",
    model: "Mustang GT",
    engine: "5.0-litre V8",
    image: "/speedfest/mustang-gt.png",
    studioImage: "/speedfest/studio/mustang-gt.png",
    specs: { zeroToHundredSec: 4.3, topSpeedKmh: 250, powerHp: 450, valueInr: 75e5 },
  },
]

export const CITIES: City[] = [
  { id: "bangalore", name: "Bangalore", code: "BLR", region: "Karnataka" },
  { id: "mumbai", name: "Mumbai", code: "MUM", region: "Maharashtra" },
  { id: "delhi", name: "Delhi", code: "DEL", region: "Delhi" },
  { id: "hyderabad", name: "Hyderabad", code: "HYD", region: "Telangana" },
  { id: "chennai", name: "Chennai", code: "CHE", region: "Tamil Nadu" },
  { id: "kochi", name: "Kochi", code: "KOC", region: "Kerala" },
  { id: "ahmedabad", name: "Ahmedabad", code: "AHM", region: "Gujarat" },
  { id: "goa", name: "Goa", code: "GOA", region: "Goa" },
  { id: "kolkata", name: "Kolkata", code: "KOL", region: "West Bengal" },
  { id: "chandigarh", name: "Chandigarh", code: "CHD", region: "Chandigarh" },
]

export const CONTACT = {
  email: "hello@turboridesupercars.com",
  phone: "+918951806104",
  phoneLabel: "+91 8951806104",
  whatsapp: "918951806104",
  gameUrl: "https://game.turboridesupercars.com",
  instagram: "https://instagram.com/turboride9",
  googleReviews: "https://share.google/00H6ImtOb8rtF9P9J",
} as const

export const LEGAL = {
  privacy: "https://turboridesupercars.com/privacy-policy",
  refund: "https://turboridesupercars.com/refund-policy",
  terms: "https://turboridesupercars.com/terms-and-conditions",
} as const

export function getCar(id: string): Car | undefined {
  return CARS.find((c) => c.id === id)
}

export function getCity(id: string): City | undefined {
  return CITIES.find((c) => c.id === id)
}

const inrFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 })
const decFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 })

/** ₹25,000 */
export function inr(n: number): string {
  return `₹${inrFmt.format(n)}`
}

/** ₹25K */
export function inrK(n: number): string {
  return `₹${decFmt.format(n / 1e3)}K`
}

/** ₹2 Cr / ₹75 L */
export function inrShort(n: number): string {
  return n < 1e7 ? `₹${decFmt.format(n / 1e5)} L` : `₹${decFmt.format(n / 1e7)} Cr`
}

export function carsLabel(n: number): string {
  return `${n} ${n === 1 ? "car" : "cars"}`
}

const listFmt = new Intl.ListFormat("en", { style: "long", type: "conjunction" })
export function carNames(ids: string[]): string {
  return listFmt.format(CARS.filter((c) => ids.includes(c.id)).map((c) => c.name))
}
