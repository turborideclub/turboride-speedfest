import type { Metadata } from "next"
import { ResetForm } from "@/components/admin/reset-form"
import { isResetTokenValid } from "@/lib/speedfest/admin/auth"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Set a new password", referrer: "no-referrer" }

export default async function AdminResetPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = (await searchParams).token
  const token = typeof raw === "string" ? raw : ""
  const valid = await isResetTokenValid(token).catch(() => false)
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-2">
        <a href="/" className="font-display text-2xl leading-none font-extrabold uppercase italic">
          Turboride <span className="text-primary">Speedfest</span>
        </a>
        <p className="text-sm font-semibold text-muted-foreground">Admin console</p>
      </div>
      {valid ? (
        <ResetForm token={token} />
      ) : (
        <div className="flex flex-col gap-4 rounded-xl border bg-card p-5 sm:p-6">
          <h1 className="font-display text-4xl leading-none font-extrabold uppercase italic">Link expired</h1>
          <p className="leading-relaxed text-muted-foreground">This reset link has expired or was already used. Ask for a new one from the log-in page.</p>
          <a href="/admin/login" className="font-medium underline underline-offset-4 hover:text-primary">
            Back to log in
          </a>
        </div>
      )}
    </main>
  )
}
