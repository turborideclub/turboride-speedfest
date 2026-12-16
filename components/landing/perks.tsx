import { BadgePercent, Camera, Trophy } from "lucide-react"

export function PerksSection() {
  return (
    <section id="perks" className="scroll-mt-16 bg-secondary">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-16 sm:px-6 md:py-24">
        <div className="flex max-w-2xl flex-col gap-3">
          <p className="text-sm font-semibold tracking-widest text-primary uppercase">
            Pre-registration perks
          </p>
          <h2 className="font-display text-4xl leading-none font-extrabold text-balance break-words uppercase italic sm:text-5xl">
            Register early. Get 3 perks.
          </h2>
          <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
            These are only for drivers who pre-register.
          </p>
        </div>
        <div className="flex flex-col gap-4">
          <ul className="grid gap-4 md:grid-cols-2">
            <li className="flex flex-col gap-3 rounded-xl border bg-card p-6">
              <div className="flex items-center justify-between gap-3">
                <BadgePercent className="size-6 text-primary" aria-hidden="true" />
                <span className="rounded-md bg-accent px-2 py-1 text-sm leading-none font-semibold text-accent-foreground">
                  Worth ₹5,000 per car
                </span>
              </div>
              <h3 className="font-display text-3xl leading-none font-extrabold uppercase italic">
                20% Early Bird Discount
              </h3>
              <p className="leading-relaxed text-muted-foreground">
                ₹20,000 per car instead of ₹25,000.
              </p>
            </li>
            <li className="flex flex-col gap-3 rounded-xl border bg-card p-6">
              <div className="flex items-center justify-between gap-3">
                <Camera className="size-6 text-primary" aria-hidden="true" />
                <span className="rounded-md bg-accent px-2 py-1 text-sm leading-none font-semibold text-accent-foreground">
                  Worth ₹5,000
                </span>
              </div>
              <h3 className="font-display text-3xl leading-none font-extrabold uppercase italic">
                Free photoshoot
              </h3>
              <p className="leading-relaxed text-muted-foreground">
                5 HD photos with every car you pick.
              </p>
            </li>
          </ul>
          <ul className="grid gap-4">
            <li id="game" className="flex scroll-mt-24 flex-col overflow-hidden rounded-xl border bg-card md:flex-row">
              <div className="md:w-1/2 md:shrink-0 md:*:h-full">
                <img alt="A burgundy iPhone 18 Pro Max, the prize for the top 10 COINRUSH scorers" loading="lazy" width="1344" height="756" decoding="async" data-nimg="1" className="aspect-video w-full object-cover" style={{color: "transparent"}} src="/speedfest/iphone-prize.png" />
              </div>
              <div className="flex flex-col gap-3 p-6 md:justify-center lg:p-10">
                <div className="flex items-center justify-between gap-3">
                  <Trophy className="size-6 text-primary" aria-hidden="true" />
                  <span className="rounded-md bg-accent px-2 py-1 text-sm leading-none font-semibold text-accent-foreground">
                    Worth ₹1,79,900
                  </span>
                </div>
                <h3 className="font-display text-4xl leading-none font-extrabold text-balance uppercase italic">
                  Win an iPhone 18 Pro Max
                </h3>
                <p className="leading-relaxed text-pretty text-muted-foreground">
                  Pre-register today and get 1 game code for each car you register, to play{" "}
                  <a href="https://game.turboridesupercars.com" target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-4 hover:text-primary">
                    Turboride COINRUSH
                    <span className="sr-only">
                      (opens in a new tab)
                    </span>
                  </a>
                  , our online racing game. The top 10 scorers each win an iPhone 18 Pro Max.
                </p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </section>
  )
}
