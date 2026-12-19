"use client"

import { ClipboardList, ExternalLink, LayoutGrid, LogOut, Mail, MessageSquare, Settings, Store } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { logoutAction } from "@/app/admin/actions"
import { cn } from "@/lib/utils"

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutGrid },
  { href: "/admin/bookings", label: "Bookings", icon: ClipboardList },
  { href: "/admin/franchise", label: "Franchise", icon: Store },
  { href: "/admin/emails", label: "Email automation", icon: Mail },
  { href: "/admin/messages", label: "Messages", icon: MessageSquare },
  { href: "/admin/settings", label: "Settings", icon: Settings },
]

export function Sidebar({ name, email, unread }: { name: string; email: string; unread: number }) {
  const path = usePathname()
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href))
  return (
    <aside className="flex flex-col gap-6 border-b bg-muted/60 p-4 lg:sticky lg:top-0 lg:h-svh lg:w-64 lg:shrink-0 lg:border-r lg:border-b-0 lg:p-5">
      <div className="flex flex-col gap-1">
        <Link href="/admin" className="font-display text-2xl leading-none font-extrabold uppercase italic">
          Turboride <span className="text-primary">Speedfest</span>
        </Link>
        <p className="text-sm font-semibold text-muted-foreground">Admin console</p>
      </div>
      <nav aria-label="Admin" className="flex flex-wrap gap-1 lg:flex-col lg:flex-nowrap">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={active(href) ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg border border-transparent px-3 py-2 text-base font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground",
              active(href) && "border-border bg-card text-foreground shadow-xs",
            )}
          >
            <Icon className={cn("size-4", active(href) && "text-primary")} aria-hidden="true" />
            {label}
            {href === "/admin/messages" && unread > 0 ? (
              <span className="ml-auto rounded-full bg-primary px-2 text-xs leading-5 font-semibold text-primary-foreground">{unread}</span>
            ) : null}
          </Link>
        ))}
      </nav>
      <div className="hidden flex-col gap-3 border-t pt-4 lg:mt-auto lg:flex">
        <div className="min-w-0">
          <p className="truncate font-semibold">{name}</p>
          <p className="truncate text-sm text-muted-foreground">{email}</p>
        </div>
        <SidebarLinks />
      </div>
      <div className="flex items-center justify-between gap-3 lg:hidden">
        <p className="truncate text-sm text-muted-foreground">{email}</p>
        <SidebarLinks row />
      </div>
    </aside>
  )
}

function SidebarLinks({ row }: { row?: boolean }) {
  return (
    <div className={cn("flex gap-2 text-sm", row ? "flex-row items-center gap-4" : "flex-col")}>
      <a href="/" target="_blank" rel="noreferrer" className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
        <ExternalLink className="size-4" aria-hidden="true" />
        View site
      </a>
      <form action={logoutAction}>
        <button type="submit" className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
          <LogOut className="size-4" aria-hidden="true" />
          Log out
        </button>
      </form>
    </div>
  )
}
