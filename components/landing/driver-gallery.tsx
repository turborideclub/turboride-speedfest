import { VideoTile } from "./video-tile"

/** Alt text of /speedfest/gallery/driver-01.jpg, driver-02.jpg and so on, in order. */
const PHOTOS = [
  "Two guests posing beside the yellow Porsche at the event",
  "A couple posing beside the yellow Porsche",
  "A guest leaning against the yellow Porsche",
  "A couple standing beside the yellow Porsche",
  "A guest posing beside the yellow Porsche",
  "A guest posing by the rear of the yellow Porsche",
  "A couple sharing a moment beside the open Porsche door",
  "A family posing with their child beside the yellow Porsche",
  "A guest standing beside the yellow Porsche",
  "A guest seated beside the open door of the yellow Porsche",
  "A guest seated beside the yellow Porsche",
  "Three guests posing together beside the yellow Porsche",
  "A couple posing beside the yellow Porsche",
  "A guest seated on the yellow Porsche",
  "A guest celebrating beside the yellow Porsche",
  "A couple sharing a moment beside the open Porsche door",
  "A couple beside the yellow Porsche",
  "A couple posing beside the open yellow Porsche",
  "A couple standing beside the yellow Porsche",
  "A guest standing in front of the yellow Porsche",
]

/** YouTube ids. */
const VIDEOS = [
  "YOp5GE2JAEs",
  "vD_I5pPavaU",
  "DtJmOB_MBL0",
  "HDmgAddEyeo",
  "oXAP7s6OJKw",
  "EHtGuiQXO0g",
  "kLW3Q2hZ8hQ",
  "4IE4Iwxsj1Q",
  "85LxfIkBF68",
  "HLqZywFNVPc",
  "feg_v81y09g",
  "AWVciLGYh2w",
  "DFsQtJwgTvM",
]

/** YouTube has no default portrait thumbnail for these, so they use a frame of the video. */
const NO_DEFAULT_THUMB = ["HDmgAddEyeo", "4IE4Iwxsj1Q"]

const TILE = "w-56 shrink-0 overflow-hidden rounded-xl sm:w-64"

/**
 * A strip that scrolls by itself. The content is there twice so the loop has no gap; the second
 * copy is hidden from screen readers and the keyboard. It stops on hover, on focus and while a
 * video plays (globals.css).
 */
function Marquee({ label, reverse, children }: { label: string; reverse?: boolean; children: (copy: boolean) => React.ReactNode }) {
  return (
    <div role="region" aria-label={label} className="marquee">
      <div className="marquee-track flex w-max gap-4 py-1" data-reverse={reverse || undefined}>
        <ul className="flex shrink-0 gap-4">{children(false)}</ul>
        <ul className="flex shrink-0 gap-4" aria-hidden="true">
          {children(true)}
        </ul>
      </div>
    </div>
  )
}

export function DriverPhotos() {
  return (
    <Marquee label="Photos from our drivers">
      {(copy) =>
        PHOTOS.map((alt, i) => (
          <li key={i} className={`${TILE} border bg-card`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt={copy ? "" : alt}
              loading="lazy"
              decoding="async"
              width={640}
              height={800}
              className="aspect-[4/5] w-full object-cover"
              src={`/speedfest/gallery/driver-${String(i + 1).padStart(2, "0")}.jpg`}
            />
          </li>
        ))
      }
    </Marquee>
  )
}

export function DriverVideos() {
  return (
    <Marquee label="More driver videos" reverse>
      {(copy) =>
        VIDEOS.map((id, i) => (
          <li key={id} className={`${TILE} grid aspect-[4/5] grid-rows-1 bg-muted`}>
            <VideoTile
              url={`https://youtu.be/${id}`}
              title={`Customer drive video ${i + 1}`}
              thumbnail={NO_DEFAULT_THUMB.includes(id) ? `https://i.ytimg.com/vi/${id}/oar2.jpg` : undefined}
              rounded="rounded-xl"
              playSize="size-16"
              iconSize="size-7"
              thumbWidth={540}
              thumbHeight={960}
              tabIndex={copy ? -1 : undefined}
            />
          </li>
        ))
      }
    </Marquee>
  )
}
