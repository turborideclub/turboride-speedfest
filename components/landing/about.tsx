import { Star } from "lucide-react"
import { DriverPhotos, DriverVideos } from "./driver-gallery"
import { GoogleReviews } from "./google-reviews"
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
        <div className="flex min-w-0 flex-col gap-4">
          <h3 className="font-display text-3xl leading-none font-extrabold uppercase italic">
            Live Google Reviews
          </h3>
          <GoogleReviews />
          <DriverPhotos />
          <h4 className="text-lg font-semibold">
            More driver videos
          </h4>
          <DriverVideos />
        </div>
      </div>
    </section>
  )
}
