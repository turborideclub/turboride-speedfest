import type { Metadata } from "next"
import { FranchiseTable } from "@/components/admin/franchise-table"
import { PageHeader } from "@/components/admin/ui"
import { requireAdmin } from "@/lib/speedfest/admin/auth"
import { CITIES, inr } from "@/lib/speedfest/catalog"
import { listFranchiseApplications } from "@/lib/speedfest/franchise"
import { FRANCHISE } from "@/lib/speedfest/franchise-catalog"

export const metadata: Metadata = { title: "Franchise" }

export default async function FranchisePage() {
  await requireAdmin("/admin/franchise")
  const apps = await listFranchiseApplications()
  const by = (s: string) => apps.filter((a) => a.status === s)
  const pending = by("pending")
  const approved = by("approved")
  const rejected = by("rejected")
  const refunded = rejected.reduce((n, a) => n + a.eoiAmount, 0)
  const held = apps.reduce((n, a) => n + (a.status === "rejected" ? 0 : a.eoiAmount), 0)
  return (
    <>
      <PageHeader
        title="Franchise applications"
        lead={`${apps.length} applicant${apps.length === 1 ? " has" : "s have"} paid the EOI fee of ${inr(FRANCHISE.eoiFee)}. Open an application to approve or reject it.`}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Awaiting review" value={String(pending.length)} detail="Paid the EOI fee and not decided yet." />
        <Kpi label="Approved" value={String(approved.length)} detail={`Each one pays the balance of ${inr(FRANCHISE.balance)}.`} />
        <Kpi label="Rejected" value={String(rejected.length)} detail={`${inr(refunded)} in EOI fees to refund.`} />
        <Kpi label="EOI fees held" value={inr(held)} detail={`${inr(FRANCHISE.eoiFee)} per applicant, after refunds.`} />
      </div>
      <FranchiseTable rows={apps} cities={[...CITIES].sort((a, b) => a.name.localeCompare(b.name)).map((c) => ({ id: c.id, name: c.name }))} />
    </>
  )
}

function Kpi({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-5">
      <p className="text-sm font-semibold">{label}</p>
      <p className="font-display text-4xl leading-none font-extrabold uppercase italic tabular-nums">{value}</p>
      <p className="text-sm leading-relaxed text-muted-foreground">{detail}</p>
    </div>
  )
}
