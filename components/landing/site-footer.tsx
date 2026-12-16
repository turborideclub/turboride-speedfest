import { LEGAL } from "@/lib/speedfest/catalog"
export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <p className="font-display text-xl leading-none font-extrabold uppercase italic">
          Turboride{" "}
          <span className="text-primary">
            Speedfest
          </span>
        </p>
        <nav aria-label="Footer">
          <ul className="flex flex-col gap-1 md:flex-row md:flex-wrap md:items-center md:gap-x-3">
            <li className="flex items-center gap-3">
              <a className="py-1 text-sm font-medium underline underline-offset-4 hover:text-primary" href={LEGAL.privacy} target="_blank" rel="noopener noreferrer">
                Privacy Policy
              </a>
            </li>
            <li className="flex items-center gap-3">
              <span aria-hidden="true" className="hidden text-muted-foreground md:inline">
                •
              </span>
              <a className="py-1 text-sm font-medium underline underline-offset-4 hover:text-primary" href={LEGAL.refund} target="_blank" rel="noopener noreferrer">
                Cancellation & Refund Policy
              </a>
            </li>
            <li className="flex items-center gap-3">
              <span aria-hidden="true" className="hidden text-muted-foreground md:inline">
                •
              </span>
              <a className="py-1 text-sm font-medium underline underline-offset-4 hover:text-primary" href={LEGAL.terms} target="_blank" rel="noopener noreferrer">
                Terms & Conditions
              </a>
            </li>
            <li className="flex items-center gap-3">
              <span aria-hidden="true" className="hidden text-muted-foreground md:inline">
                •
              </span>
              <a className="py-1 text-sm font-medium underline underline-offset-4 hover:text-primary" href="/members">
                Member Login
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  )
}
