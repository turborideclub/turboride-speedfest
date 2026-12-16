import { ArrowLeft } from "lucide-react"

export function SimpleHeader({ backHref = "/#register" }: { backHref?: string }) {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <a className="font-display text-2xl leading-none font-extrabold uppercase italic" href="/">
          Turboride <span className="text-primary">Speedfest</span>
        </a>
        <a className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground" href={backHref}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back
        </a>
      </div>
    </header>
  )
}
