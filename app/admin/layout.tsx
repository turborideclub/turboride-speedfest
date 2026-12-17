import type { Metadata } from "next"

export const metadata: Metadata = {
  title: { default: "Admin | Turboride Speedfest", template: "%s | Speedfest admin" },
  robots: { index: false, follow: false },
}

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-svh bg-background">{children}</div>
}
