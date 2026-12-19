import type { Metadata } from "next"
import { EmailAutomation } from "@/components/admin/email-automation"
import { PageHeader } from "@/components/admin/ui"
import { requireAdmin } from "@/lib/speedfest/admin/auth"
import { CITIES } from "@/lib/speedfest/catalog"
import { getFromAddress } from "@/lib/speedfest/email"
import { listBulkEmails, outboxPending } from "@/lib/speedfest/emails/admin"
import { bulkAudienceCounts } from "@/lib/speedfest/emails/automations"
import { getCopyConfig, getTemplates } from "@/lib/speedfest/emails/send"
import { sampleVars } from "@/lib/speedfest/emails/templates"

export const metadata: Metadata = { title: "Email automation" }

export default async function EmailsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin("/admin/emails")
  const sp = await searchParams
  const [templates, copy, from, counts, bulk, pending] = await Promise.all([
    getTemplates(),
    getCopyConfig(),
    getFromAddress(),
    bulkAudienceCounts(),
    listBulkEmails(),
    outboxPending(),
  ])
  const on = templates.filter((t) => t.enabled).length
  return (
    <>
      <PageHeader
        title="Email automation"
        lead="Edit the copy for every automated email sent to customers, or send a one-off bulk email to a group of members."
        action={
          <p className="text-sm whitespace-nowrap text-muted-foreground">
            {on} of {templates.length} emails are on{pending ? ` · ${pending} sending` : ""}
          </p>
        }
      />
      <EmailAutomation
        initialTab={sp.tab === "bulk" ? "bulk" : "automated"}
        templates={templates}
        samples={sampleVars(copy)}
        from={`Turboride Speedfest <${from}>`}
        counts={counts}
        cities={[...CITIES].sort((a, b) => a.name.localeCompare(b.name)).map((c) => ({ id: c.id, name: c.name }))}
        bulk={bulk}
      />
    </>
  )
}
