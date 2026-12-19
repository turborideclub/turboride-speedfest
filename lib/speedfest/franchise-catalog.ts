/** Franchise terms, form options and FAQ (from the client's prototype). Pure, safe on the client. */
import { getCity, inr } from "./catalog"

export const FRANCHISE = {
  fee: 500000,
  eoiFee: 5000,
  balance: 495000,
  salePrice: 20000,
  commissionPercent: 75,
  commissionPerSale: 15000,
  companyPercent: 25,
  maxPeoplePerDay: 80,
  maxEarning: 1200000,
} as const

export type Option = { value: string; label: string }

export const FUNDING: Option[] = [
  { value: "own-funds", label: "Yes, from my own funds" },
  { value: "loan-or-partner", label: "Yes, with a loan or a partner" },
  { value: "not-yet", label: "Not yet" },
]

export const TIMELINE: Option[] = [
  { value: "now", label: "Right away" },
  { value: "one-month", label: "Within 1 month" },
  { value: "three-months", label: "Within 3 months" },
  { value: "later", label: "After 3 months" },
]

export const SITE: Option[] = [
  { value: "yes", label: "Yes, I have a site in mind" },
  { value: "no", label: "No, not yet" },
]

export const SITE_TENURE: Option[] = [
  { value: "owned", label: "Owned" },
  { value: "leased", label: "Leased" },
  { value: "rented", label: "Rented" },
]

export const QUESTIONS = {
  funding: `Can you pay the franchise cost of ${inr(FRANCHISE.fee)}?`,
  timeline: "If you are chosen, how soon can you pay the balance?",
  site: "Do you have a site in mind for the event?",
  siteTenure: "Is the site owned, leased or rented?",
  siteHelp: "I will help find a suitable site and help get the local permissions for the event.",
}

export function optionLabel(options: Option[], value: string | null | undefined): string {
  return options.find((o) => o.value === value)?.label ?? ""
}

export function siteLabel(site: string, tenure: string | null): string {
  const s = optionLabel(SITE, site)
  const t = optionLabel(SITE_TENURE, tenure)
  return t ? `${s} (${t.toLowerCase()})` : s
}

export type FranchiseStatus = "pending" | "approved" | "rejected"

export const STATUS_LABEL: Record<FranchiseStatus, string> = {
  pending: "Awaiting review",
  approved: "Approved",
  rejected: "Rejected",
}

/** What an applicant can see and the admin reviews. */
export type FranchiseApplication = {
  id: string
  name: string
  email: string
  phone: string
  cityId: string
  area: string
  background: string
  funding: string
  timeline: string
  site: string
  siteTenure: string | null
  willHelp: boolean
  eoiAmount: number
  status: FranchiseStatus
  appliedOn: string
  decidedOn: string | null
}

export function answers(a: FranchiseApplication): { label: string; value: string }[] {
  return [
    { label: "City and area", value: `${getCity(a.cityId)?.name ?? a.cityId}, ${a.area}` },
    { label: "Business or work experience", value: a.background },
    { label: `Can pay the ${inr(FRANCHISE.fee)} franchise cost`, value: optionLabel(FUNDING, a.funding) },
    { label: "Can pay the balance", value: optionLabel(TIMELINE, a.timeline) },
    { label: "Site for the event", value: siteLabel(a.site, a.siteTenure) },
    {
      label: "Site and local permissions",
      value: a.willHelp ? "Agreed to help find the site and get local permissions." : "Did not agree.",
    },
  ]
}

export const FRANCHISE_FAQ = [
  {
    id: "fico",
    question: "What is a FICO franchise?",
    answer:
      "FICO means franchise invested, company operated. You invest in the franchise. Turboride visits your city, does the marketing in local media and on social media, and conducts the Speedfest event.",
  },
  {
    id: "cost",
    question: "How much does a franchise cost?",
    answer: `The proposed franchise cost is ${inr(FRANCHISE.fee)}. You first pay an expression of interest (EOI) fee of ${inr(FRANCHISE.eoiFee)}. If you are chosen, you pay the balance of ${inr(FRANCHISE.balance)} to become the official franchise.`,
  },
  {
    id: "eoi",
    question: "Does the EOI fee guarantee me a franchise?",
    answer: "No. Paying the EOI fee means your application will be considered.",
  },
  {
    id: "earnings",
    question: "How much can a franchise earn?",
    answer: `You make ${FRANCHISE.commissionPercent}% commission on each sale. That is ${inr(FRANCHISE.commissionPerSale)} out of ${inr(FRANCHISE.salePrice)} per car, and Turboride keeps the rest. With up to ${FRANCHISE.maxPeoplePerDay} people a day at ${inr(FRANCHISE.salePrice)} per person, a franchise can earn up to ${inr(FRANCHISE.maxEarning)} per event. This is the maximum, not a guaranteed amount.`,
  },
  {
    id: "eoi-refund",
    question: "Is the EOI fee refunded if I am not chosen?",
    answer: `Yes. If you are not selected, your EOI fee of ${inr(FRANCHISE.eoiFee)} is refunded.`,
  },
]
