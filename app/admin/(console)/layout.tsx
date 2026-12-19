import { headers } from "next/headers"
import { after } from "next/server"
import { Sidebar } from "@/components/admin/sidebar"
import { requireAdmin } from "@/lib/speedfest/admin/auth"
import { unreadMessages } from "@/lib/speedfest/admin/stats"
import { drainOutboxInBackground } from "@/lib/speedfest/emails/send"

export const dynamic = "force-dynamic"

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin((await headers()).get("x-admin-path") ?? "/admin")
  const unread = await unreadMessages()
  // Anything left in the email outbox (a send cut short) goes out after the page loads.
  after(drainOutboxInBackground)
  return (
    <div className="flex min-h-svh flex-col lg:flex-row">
      <Sidebar name={admin.name} email={admin.email} unread={unread} />
      <main className="mx-auto flex w-full max-w-[1400px] min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  )
}
