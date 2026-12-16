import { btn } from "@/components/ui/btn"

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <a href="/#top" className="font-display text-2xl leading-none font-extrabold uppercase italic">
          Turboride{" "}
          <span className="text-primary">
            Speedfest
          </span>
        </a>
        <nav aria-label="Main" className="hidden items-center gap-6 md:flex">
          <a href="/#cars" className="text-sm font-medium text-muted-foreground hover:text-foreground">
            Cars
          </a>
          <a href="/#cities" className="text-sm font-medium text-muted-foreground hover:text-foreground">
            Cities
          </a>
          <a href="/#perks" className="text-sm font-medium text-muted-foreground hover:text-foreground">
            Perks
          </a>
          <a href="/#how-it-works" className="text-sm font-medium text-muted-foreground hover:text-foreground">
            Pricing
          </a>
          <a href="/#faq" className="text-sm font-medium text-muted-foreground hover:text-foreground">
            FAQ
          </a>
        </nav>
        <a href="/#register" role="button" tabIndex={0} data-slot="button" className={btn("primary", "h-10 px-4")}>
          Pre-register
          <span className="hidden sm:inline">
            · ₹1,000
          </span>
        </a>
      </div>
    </header>
  )
}
