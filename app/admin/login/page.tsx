import { ArrowLeft } from "lucide-react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { LoginForm } from "@/components/admin/login-form"
import { getAdmin } from "@/lib/speedfest/admin/auth"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Admin log in" }

function safeNext(v: unknown): string {
  const s = typeof v === "string" ? v : ""
  return /^\/admin(\/[a-z0-9-]+)*(\?[^#]*)?$/.test(s) && !s.startsWith("/admin/login") && !s.startsWith("/admin/reset") ? s : "/admin"
}

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const next = safeNext((await searchParams).next)
  if (await getAdmin()) redirect(next)
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-2">
        <a href="/" className="font-display text-2xl leading-none font-extrabold uppercase italic">
          Turboride <span className="text-primary">Speedfest</span>
        </a>
        <p className="text-sm font-semibold text-muted-foreground">Admin console</p>
      </div>
      <LoginForm next={next} />
      <a href="/" className="flex items-center gap-2 self-start text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to site
      </a>
    </main>
  )
}
