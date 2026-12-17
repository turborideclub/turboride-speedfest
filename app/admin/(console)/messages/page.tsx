import type { Metadata } from "next"
import { MessageList } from "@/components/admin/message-list"
import { PageHeader } from "@/components/admin/ui"
import { requireAdmin } from "@/lib/speedfest/admin/auth"
import { listMessages } from "@/lib/speedfest/admin/stats"

export const metadata: Metadata = { title: "Messages" }

export default async function MessagesPage() {
  await requireAdmin("/admin/messages")
  const { rows, unread } = await listMessages()
  return (
    <>
      <PageHeader
        title="Messages"
        lead={`Questions sent from the contact form on the site. ${unread ? `${unread} unread.` : "All read."} Each one is also emailed to you.`}
      />
      <MessageList rows={rows} />
    </>
  )
}
