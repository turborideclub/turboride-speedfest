"use client"

import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { btn } from "@/components/ui/btn"

const SLIDES = ["The Speedfest film", "The cars on city roads"] as const
const IMAGE_SLIDE_MS = 6000

export function Hero({ preRegLabel, cityCount, entriesPerCity, stats }: {
  preRegLabel: string
  cityCount: number
  entriesPerCity: number
  stats: { value: string; label: string }[]
}) {
  const [slide, setSlide] = useState(0)
  const [paused, setPaused] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    if (slide === 0 && !paused) {
      v.currentTime = 0
      v.play().catch(() => setSlide(1))
    } else {
      v.pause()
    }
  }, [slide, paused])

  useEffect(() => {
    if (slide !== 1 || paused) return
    const t = setTimeout(() => setSlide(0), IMAGE_SLIDE_MS)
    return () => clearTimeout(t)
  }, [slide, paused])

  const go = (d: number) => setSlide((s) => (s + d + SLIDES.length) % SLIDES.length)

  return (
    <section id="top" className="scroll-mt-16">
      <div className="relative isolate flex h-[calc(100svh-4rem-1px)] min-h-[30rem] flex-col overflow-hidden">
        <div className="absolute inset-0 -z-10">
          <picture>
            <source media="(orientation: landscape)" srcSet="/speedfest/hero-road-wide.png" />
            <img alt="A Porsche 911, Lamborghini Huracán, Ferrari 488, McLaren GT and Mustang GT lined up side by side across an empty highway" loading="eager" fetchPriority="high" decoding="async" className={cn("object-cover transition-[opacity,visibility] duration-500 motion-reduce:transition-none object-[center_80%] short-phone:object-[center_65%] landscape:object-[center_75%]", slide === 1 ? "visible opacity-100" : "invisible opacity-0")} style={{position: "absolute", height: "100%", width: "100%", left: "0", top: "0", right: "0", bottom: "0", color: "transparent"}} src="/speedfest/hero-road-tall.png" />
          </picture>
          <video ref={videoRef} onEnded={() => setSlide(1)} src="/speedfest/videos/hero-film.mp4" muted playsInline disablePictureInPicture disableRemotePlayback preload="auto" aria-hidden="true" tabIndex={-1} className={cn("absolute inset-0 size-full object-cover transition-[opacity,visibility] duration-500 motion-reduce:transition-none", slide === 0 ? "visible opacity-100" : "invisible opacity-0")} />
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-3/5 bg-linear-to-b from-background/90 via-background/50 to-transparent" />
        </div>
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center gap-3 px-4 pt-6 pb-4 text-center sm:gap-6 sm:px-6 sm:pt-10 sm:pb-6">
          <h1 className="font-display text-hero leading-[0.9] font-extrabold text-balance uppercase italic motion-safe:delay-100 short-phone:text-hero-short sm:text-6xl lg:text-7xl motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-700 motion-safe:fill-mode-both">
            <span className="block whitespace-nowrap">
              Drive and experience
            </span>
            <span className="block">
              <span className="whitespace-nowrap">
                5 supercars.
              </span>
              {" "}
              <span className="whitespace-nowrap text-primary">
                In your city.
              </span>
            </span>
          </h1>
          <p className="max-w-4xl text-hero-lead leading-relaxed font-medium text-pretty motion-safe:delay-200 sm:text-xl motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-700 motion-safe:fill-mode-both">
            <span className="block whitespace-nowrap sm:inline sm:whitespace-normal">
              Turboride Speedfest is coming to {cityCount} cities.
            </span>
            {" "}
            <span className="block whitespace-nowrap sm:inline sm:whitespace-normal">
              Only {entriesPerCity} entries per city.
            </span>
          </p>
          <a href="#register" role="button" tabIndex={0} data-slot="button" className={btn("primary", "mt-auto h-12 w-full px-6 text-base motion-safe:delay-300 sm:mt-0 sm:w-auto motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-700 motion-safe:fill-mode-both")}>
            Pre-register for {preRegLabel}
            <ArrowRight aria-hidden="true" data-icon="inline-end" />
          </a>
          <div role="group" aria-label="Hero slideshow" className="absolute right-4 bottom-20 flex items-center gap-1 rounded-lg border bg-background p-1 not-focus-within:sr-only sm:right-6 sm:bottom-6">
            <button type="button" tabIndex={0} data-slot="button" aria-label="Previous slide" onClick={() => go(-1)} className={btn("ghost", "size-11 sm:size-9")}>
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <p aria-live="off" className="min-w-10 text-center text-sm font-semibold tabular-nums">
              <span className="sr-only">Slide </span>
              {slide + 1}
              <span aria-hidden="true">/</span>
              <span className="sr-only"> of </span>
              {SLIDES.length}
              <span className="sr-only">: {SLIDES[slide]}</span>
            </p>
            <button type="button" tabIndex={0} data-slot="button" aria-label="Next slide" onClick={() => go(1)} className={btn("ghost", "size-11 sm:size-9")}>
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
            <button type="button" aria-label={paused ? "Play slideshow" : "Pause slideshow"} onClick={() => setPaused((p) => !p)} className={btn("ghost", "size-11 sm:size-9")}>
              {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
          {stats.map((st) => (
            <div key={st.label} className="flex flex-col gap-1 border-l-2 border-primary pl-4">
              <dt className="order-last text-base text-muted-foreground">{st.label}</dt>
              <dd className="font-display text-4xl leading-none font-extrabold whitespace-nowrap italic lg:text-5xl">{st.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
