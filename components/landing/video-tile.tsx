"use client"

import { Play } from "lucide-react"
import { useState } from "react"
import { cn } from "@/lib/utils"

function youtubeId(url: string): string {
  const m = url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/)
  return m ? m[1] : ""
}

/** Thumbnail with a play button; tapping swaps in the YouTube player. */
export function VideoTile({ url, title, thumbnail, rounded, playSize, iconSize, thumbWidth, thumbHeight, tabIndex }: {
  url: string
  title: string
  thumbnail?: string
  rounded: string
  playSize: string
  iconSize: string
  thumbWidth: number
  thumbHeight: number
  tabIndex?: number
}) {
  const [playing, setPlaying] = useState(false)
  const id = youtubeId(url)
  if (playing && id) {
    return (
      <iframe
        className={cn("col-start-1 row-start-1 size-full", rounded)}
        src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      />
    )
  }
  return (
    <button
      type="button"
      tabIndex={tabIndex}
      aria-label={`Play video: ${title}`}
      onClick={() => setPlaying(true)}
      className={cn(
        "group col-start-1 row-start-1 grid size-full min-h-0 cursor-pointer grid-rows-1 place-items-center focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring",
        rounded,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt=""
        loading="lazy"
        width={thumbWidth}
        height={thumbHeight}
        className="col-start-1 row-start-1 size-full min-h-0 object-cover"
        src={thumbnail || `https://i.ytimg.com/vi/${id}/oardefault.jpg`}
      />
      <span
        className={cn(
          "col-start-1 row-start-1 flex items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform group-hover:scale-110",
          playSize,
        )}
      >
        <Play className={cn("fill-current", iconSize)} aria-hidden="true" />
      </span>
    </button>
  )
}
