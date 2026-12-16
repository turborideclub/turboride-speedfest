import { CarShowcase } from "./car-showcase"
import { VideoTile } from "./video-tile"

export function CarsSection({ preRegPerCar }: { preRegPerCar: number }) {
  return (
    <section id="cars" className="flex scroll-mt-16 flex-col gap-10 bg-secondary py-16 md:py-24">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="flex max-w-2xl flex-col gap-3">
          <p className="text-sm font-semibold tracking-widest text-primary uppercase">
            The drive
          </p>
          <h2 className="font-display text-4xl leading-none font-extrabold text-balance break-words uppercase italic sm:text-5xl">
            Choose 1 to 5 cars
          </h2>
          <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
            Drive only the cars you want. 5 laps in each car on a 1 km lap: 5 km in every car you pick, or 25 km if you take all 5.
          </p>
        </div>
      </div>
      <CarShowcase preRegPerCar={preRegPerCar} />
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="flex flex-col gap-1 rounded-xl border bg-card p-4">
            <dt className="order-last text-sm text-muted-foreground">
              in every car
            </dt>
            <dd className="font-display text-3xl leading-none font-extrabold italic">
              5 laps
            </dd>
          </div>
          <div className="flex flex-col gap-1 rounded-xl border bg-card p-4">
            <dt className="order-last text-sm text-muted-foreground">
              per lap
            </dt>
            <dd className="font-display text-3xl leading-none font-extrabold italic">
              1 km
            </dd>
          </div>
          <div className="flex flex-col gap-1 rounded-xl border bg-card p-4">
            <dt className="order-last text-sm text-muted-foreground">
              per car
            </dt>
            <dd className="font-display text-3xl leading-none font-extrabold italic">
              5 km
            </dd>
          </div>
          <div className="flex flex-col gap-1 rounded-xl border bg-card p-4">
            <dt className="order-last text-sm text-muted-foreground">
              per car
            </dt>
            <dd className="font-display text-3xl leading-none font-extrabold italic">
              30 minutes
            </dd>
          </div>
        </dl>
      </div>
      <div className="flex flex-col gap-4">
        <h3 className="px-4 text-center font-display text-3xl leading-none font-extrabold uppercase italic">
          Quick Demo
        </h3>
        <div className="aspect-video max-h-[calc(100svh-4rem-1px)] w-full overflow-hidden grid grid-rows-1 bg-muted">
          <VideoTile url="https://youtu.be/MJTmu1E8kH0" title="Speedfest Promo Concept" thumbnail="/speedfest/quick-demo-lineup.jpg" rounded="rounded-none" playSize="size-14 sm:size-20" iconSize="size-6 sm:size-9" thumbWidth={1280} thumbHeight={720} />
        </div>
      </div>
    </section>
  )
}
