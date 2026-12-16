import type { Metadata } from "next"
import { SiteFooter } from "@/components/landing/site-footer"
import { SimpleHeader } from "@/components/register/simple-header"
import { CONTACT } from "@/lib/speedfest/catalog"

export const metadata: Metadata = { title: "Members | Turboride Speedfest" }

export default function MembersPage() {
  return (
    <>
      <SimpleHeader backHref="/" />
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
        <div className="flex max-w-2xl flex-col gap-3">
          <p className="text-sm font-semibold tracking-widest text-primary uppercase">Members</p>
          <h1 className="font-display text-4xl leading-none font-extrabold uppercase italic sm:text-5xl">Member login is opening soon</h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Your confirmation email has your reference and COINRUSH game codes. Need help? Email {CONTACT.email} or WhatsApp {CONTACT.phoneLabel}.
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
