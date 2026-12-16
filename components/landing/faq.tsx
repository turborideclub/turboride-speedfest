import { Mail, Phone } from "lucide-react"
import { ContactForm } from "./contact-form"
import { FaqAccordion, type FaqItem } from "./faq-accordion"
import { btn } from "@/components/ui/btn"

export function FaqSection({ items }: { items: FaqItem[] }) {
  return (
    <section id="faq" className="scroll-mt-16 bg-secondary">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[20rem_1fr] lg:gap-16">
        <div className="flex max-w-2xl flex-col gap-3">
          <p className="text-sm font-semibold tracking-widest text-primary uppercase">
            FAQ
          </p>
          <h2 className="font-display text-4xl leading-none font-extrabold text-balance break-words uppercase italic sm:text-5xl">
            Quick answers
          </h2>
        </div>
        <FaqAccordion items={items} />
        <div id="contact" className="flex scroll-mt-24 flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h3 className="font-display text-3xl leading-none font-extrabold uppercase italic">
              Still have a question?
            </h3>
            <p className="leading-relaxed text-muted-foreground">
              Send us a message, or chat with us on WhatsApp.
            </p>
          </div>
          <dl className="flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <Mail className="mt-1 size-5 text-primary" aria-hidden="true" />
              <div className="flex min-w-0 flex-col">
                <dt className="text-sm text-muted-foreground">
                  Email
                </dt>
                <dd>
                  <a href="mailto:hello@turboridesupercars.com" className="inline-block py-1 font-semibold break-words underline-offset-4 hover:text-primary hover:underline">
                    hello@turboridesupercars.com
                  </a>
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="mt-1 size-5 text-primary" aria-hidden="true" />
              <div className="flex min-w-0 flex-col">
                <dt className="text-sm text-muted-foreground">
                  Customer care
                </dt>
                <dd>
                  <a href="tel:+918951806104" className="inline-block py-1 font-semibold break-words underline-offset-4 hover:text-primary hover:underline">
                    +91 8951806104
                  </a>
                </dd>
              </div>
            </div>
          </dl>
          <a href="https://wa.me/918951806104?text=Hi%20Turboride%2C%20I%20have%20a%20question%20about%20Speedfest." target="_blank" rel="noopener noreferrer" role="button" tabIndex={0} data-slot="button" className={btn("outline", "h-12 px-6 text-base")}>
            <img alt="" data-icon="inline-start" loading="lazy" width="20" height="20" decoding="async" data-nimg="1" className="size-5" style={{color: "transparent"}} src="/speedfest/logos/whatsapp.svg" />
            Chat on WhatsApp
            <span className="sr-only">
              (opens in a new tab)
            </span>
          </a>
        </div>
        <ContactForm />
      </div>
    </section>
  )
}
