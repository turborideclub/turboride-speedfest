import { Quote, Star } from "lucide-react"
import { VideoTile } from "./video-tile"

export function AboutSection() {
  return (
    <section id="about" className="scroll-mt-16 bg-secondary">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-16 sm:px-6 md:py-24">
        <div className="flex max-w-2xl flex-col gap-3">
          <p className="text-sm font-semibold tracking-widest text-primary uppercase">
            About Turboride
          </p>
          <h2 className="font-display text-4xl leading-none font-extrabold text-balance break-words uppercase italic sm:text-5xl">
            The team behind Speedfest
          </h2>
          <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
            Turboride Supercars has run guided supercar drives in Bengaluru for 3 years, since 2023. Speedfest takes that experience to 10 cities.
          </p>
        </div>
        <ul className="grid gap-4 md:grid-cols-3">
          <li className="flex flex-col gap-2 rounded-xl border bg-card p-6">
            <p className="flex items-center gap-2 font-display text-6xl leading-none font-extrabold text-primary italic">
              1500+
            </p>
            <h3 className="text-lg font-semibold">
              Supercar drives completed
            </h3>
            <p className="leading-relaxed text-muted-foreground">
              Guided highway drives in Bengaluru.
            </p>
          </li>
          <li className="flex flex-col gap-2 rounded-xl border bg-card p-6">
            <p className="flex items-center gap-2 font-display text-6xl leading-none font-extrabold text-primary italic">
              5.0
              <Star className="size-10 fill-accent text-accent" aria-hidden="true" />
              <span className="sr-only">
                out of 5 stars
              </span>
            </p>
            <h3 className="text-lg font-semibold">
              Google and social rating
            </h3>
            <p className="leading-relaxed text-muted-foreground">
              From verified client reviews. 13,000+ followers on Instagram.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <a href="https://share.google/00H6ImtOb8rtF9P9J" target="_blank" rel="noopener noreferrer" aria-label="Click to verify: Turboride on Google (opens in a new tab)" className="flex h-12 items-center gap-2 rounded-lg border bg-background px-2.5 text-sm font-medium whitespace-nowrap underline underline-offset-4 hover:bg-secondary">
                <img alt="" loading="lazy" width="24" height="24" decoding="async" data-nimg="1" className="size-6" style={{color: "transparent"}} src="/speedfest/logos/google.svg" />
                Click to verify
              </a>
              <a href="https://instagram.com/turboride9" target="_blank" rel="noopener noreferrer" aria-label="Click to verify: Turboride on Instagram (opens in a new tab)" className="flex h-12 items-center gap-2 rounded-lg border bg-background px-2.5 text-sm font-medium whitespace-nowrap underline underline-offset-4 hover:bg-secondary">
                <img alt="" loading="lazy" width="24" height="24" decoding="async" data-nimg="1" className="size-6" style={{color: "transparent"}} src="/speedfest/logos/instagram.svg" />
                Click to verify
              </a>
            </div>
          </li>
          <li className="flex flex-col gap-2 rounded-xl border bg-card p-6">
            <p className="flex items-center gap-2 font-display text-6xl leading-none font-extrabold text-primary italic">
              Zero
            </p>
            <h3 className="text-lg font-semibold">
              Hidden fees
            </h3>
            <p className="leading-relaxed text-muted-foreground">
              All-inclusive pricing: supercar, fuel, pilot guidance and 4K media.
            </p>
          </li>
        </ul>
        <div className="flex flex-col gap-4">
          <h3 className="font-display text-3xl leading-none font-extrabold uppercase italic">
            From the driver's seat
          </h3>
          <ul className="flex snap-x snap-mandatory gap-4 overflow-x-auto md:grid md:grid-cols-3 md:overflow-visible">
            <li className="w-64 shrink-0 snap-start md:w-auto">
              <div className="aspect-9/16 w-full overflow-hidden rounded-xl grid grid-rows-1 bg-muted">
                <VideoTile url="https://youtu.be/cDyVdCg5vJo" title="Turboride customer review by _mr.swashbuckler_" rounded="rounded-xl" playSize="size-16" iconSize="size-7" thumbWidth={540} thumbHeight={960} />
              </div>
            </li>
            <li className="w-64 shrink-0 snap-start md:w-auto">
              <div className="aspect-9/16 w-full overflow-hidden rounded-xl grid grid-rows-1 bg-muted">
                <VideoTile url="https://youtu.be/zDEWhGPGXJ8" title="Turboride customer review by chaloo.fir" rounded="rounded-xl" playSize="size-16" iconSize="size-7" thumbWidth={540} thumbHeight={960} />
              </div>
            </li>
            <li className="w-64 shrink-0 snap-start md:w-auto">
              <div className="aspect-9/16 w-full overflow-hidden rounded-xl grid grid-rows-1 bg-muted">
                <VideoTile url="https://youtu.be/uGpnjB50Bb0" title="Turboride drive video" rounded="rounded-xl" playSize="size-16" iconSize="size-7" thumbWidth={540} thumbHeight={960} />
              </div>
            </li>
          </ul>
        </div>
        <div className="flex flex-col gap-4">
          <h3 className="font-display text-3xl leading-none font-extrabold uppercase italic">
            What our drivers say
          </h3>
          <div className="grid gap-x-4 gap-y-8 md:grid-cols-3">
            <div className="flex flex-col gap-4">
              <figure className="flex flex-1 flex-col gap-4 rounded-xl border bg-card p-6">
                <Quote className="size-6 text-primary" aria-hidden="true" />
                <blockquote className="text-lg leading-relaxed text-pretty">
                  It was an amazing experience to witness the joy of driving the supercar! Must try and especially don't forget to capture your experience!
                </blockquote>
                <figcaption className="text-sm text-muted-foreground">
                  Rahul
                </figcaption>
              </figure>
              <img alt="Turboride customer leaning against the rear of the yellow Porsche 718 Cayman at sunset" loading="lazy" width="1200" height="900" decoding="async" data-nimg="1" className="aspect-4/3 w-full rounded-xl bg-muted object-cover" style={{color: "transparent", objectPosition: "center 70%"}} src="/speedfest/customers/customer-1.jpg" />
            </div>
            <div className="flex flex-col gap-4">
              <figure className="flex flex-1 flex-col gap-4 rounded-xl border bg-card p-6">
                <Quote className="size-6 text-primary" aria-hidden="true" />
                <blockquote className="text-lg leading-relaxed text-pretty">
                  Driving the Porsche 718 Cayman at 120 km/h was pure exhilaration. Laser-sharp steering response and unmistakable exhaust growl.
                </blockquote>
                <figcaption className="text-sm text-muted-foreground">
                  Naveen
                </figcaption>
              </figure>
              <img alt="Turboride customer standing in front of the yellow Porsche 718 Cayman" loading="lazy" width="1200" height="900" decoding="async" data-nimg="1" className="aspect-4/3 w-full rounded-xl bg-muted object-cover" style={{color: "transparent", objectPosition: "center 40%"}} src="/speedfest/customers/customer-2.jpg" />
            </div>
            <div className="flex flex-col gap-4">
              <figure className="flex flex-1 flex-col gap-4 rounded-xl border bg-card p-6">
                <Quote className="size-6 text-primary" aria-hidden="true" />
                <blockquote className="text-lg leading-relaxed text-pretty">
                  The complimentary photoshoot session right after the drive was stunning. We took home high-definition images beside the yellow Cayman.
                </blockquote>
                <figcaption className="text-sm text-muted-foreground">
                  Arjun and Sneha
                </figcaption>
              </figure>
              <img alt="Two Turboride customers laughing beside the yellow Porsche 718 Cayman" loading="lazy" width="1200" height="900" decoding="async" data-nimg="1" className="aspect-4/3 w-full rounded-xl bg-muted object-cover" style={{color: "transparent"}} src="/speedfest/customers/customer-3.jpg" />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
