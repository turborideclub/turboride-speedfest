import { ArrowRight } from "lucide-react"
import { btn } from "@/components/ui/btn"

export function ClosingCta() {
  return (
    <section aria-labelledby="closing-cta-title">
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-6 px-4 py-16 text-center sm:px-6 md:py-20">
        <div className="flex flex-col gap-3">
          <h2 id="closing-cta-title" className="font-display text-4xl leading-none font-extrabold text-balance uppercase italic sm:text-5xl">
            Ready to drive 5 supercars?
          </h2>
          <p className="text-lg leading-relaxed text-balance text-muted-foreground">
            Only 250 entries per city.{" "}
            <span className="whitespace-nowrap">
              Pre-register
            </span>
            {" "}today and get a 20% Early Bird Discount and a free photoshoot.
          </p>
        </div>
        <a href="#register" role="button" tabIndex={0} data-slot="button" className={btn("primary", "h-12 px-6 text-base")}>
          Pre-register for ₹1,000
          <ArrowRight aria-hidden="true" data-icon="inline-end" />
        </a>
      </div>
    </section>
  )
}
