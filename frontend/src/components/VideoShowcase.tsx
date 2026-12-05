"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Volume2, VolumeX, Play, Pause } from "lucide-react";
import type { ShowcaseVideoItem } from "@/lib/types";

function VideoTile({ item }: { item: ShowcaseVideoItem }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [failed, setFailed] = useState(false);

  const href = item.resolved_link || item.link_url || (item.product_slug ? `/product/${item.product_slug}` : null);
  const isExternal = Boolean(href && /^https?:\/\//i.test(href));

  async function togglePlayback() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      try { await video.play(); } catch { setPlaying(false); }
    } else {
      video.pause();
    }
  }

  function toggleSound() {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  }

  const actionClass = "grid h-9 w-9 place-items-center rounded-full border border-white/75 bg-black/20 text-white backdrop-blur-[2px] transition-colors hover:bg-black/55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white";

  return (
    <article className="group min-w-0">
      <div className="relative isolate aspect-[3/4] w-[82vw] max-w-[430px] shrink-0 snap-start overflow-hidden bg-[#eeeae4] sm:w-full sm:max-w-none">
        {!failed && item.video_url ? (
          <video
            ref={videoRef}
            src={item.video_url}
            poster={item.thumbnail_url || item.thumbnail || undefined}
            muted={muted}
            loop
            playsInline
            autoPlay
            preload="metadata"
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onError={() => setFailed(true)}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.02]"
          />
        ) : item.thumbnail_url || item.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.thumbnail_url || item.thumbnail || ""}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.02]"
          />
        ) : (
          <div className="absolute inset-0 bg-[#eeeae4]" />
        )}

        {!failed && item.video_url && (
          <div className="absolute bottom-3 right-3 z-10 flex gap-2 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
            <button type="button" onClick={togglePlayback} aria-label={playing ? "Pause video" : "Play video"} className={actionClass}>
              {playing ? <Pause size={15} strokeWidth={1.7} /> : <Play size={15} strokeWidth={1.7} />}
            </button>
            <button type="button" onClick={toggleSound} aria-label={muted ? "Unmute video" : "Mute video"} className={actionClass}>
              {muted ? <VolumeX size={15} strokeWidth={1.7} /> : <Volume2 size={15} strokeWidth={1.7} />}
            </button>
          </div>
        )}
      </div>
      {href && (
        <div className="pt-3">
          {isExternal ? (
            <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center border-b border-[#24231f] pb-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#24231f] transition-opacity hover:opacity-60">
              {item.cta_label || "Shop the story"}
            </a>
          ) : (
            <Link href={href} className="inline-flex min-h-8 items-center border-b border-[#24231f] pb-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#24231f] transition-opacity hover:opacity-60">
              {item.cta_label || "Shop the story"}
            </Link>
          )}
        </div>
      )}
    </article>
  );
}

export default function VideoShowcase({ videos }: { videos: ShowcaseVideoItem[] }) {
  const items = videos.filter((item) => item.active && item.video_url).slice(0, 3);
  if (items.length === 0) return null;

  return (
    <section aria-label="LarkTribe campaign films" className="w-full">
      <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:grid sm:grid-cols-3 sm:gap-2 sm:overflow-visible sm:pb-0">
        {items.map((item) => <VideoTile key={item.id} item={item} />)}
      </div>
    </section>
  );
}
