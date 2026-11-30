"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Volume2, VolumeX, Play, Pause } from "lucide-react";
import type { ShowcaseVideoItem } from "@/lib/types";

function VideoTile({ item }: { item: ShowcaseVideoItem }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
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

  return (
    <article className="group relative aspect-[4/5] w-full overflow-hidden bg-neutral-900">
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
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.025]"
        />
      ) : (
        item.thumbnail_url || item.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.thumbnail_url || item.thumbnail || ""} alt={item.title} className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-neutral-800" />
        )
      )}

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/5 to-black/15" />

      {!failed && item.video_url && (
        <button
          type="button"
          onClick={togglePlayback}
          aria-label={playing ? "Pause video" : "Play video"}
          className="absolute left-3 top-3 z-10 rounded-full bg-black/45 p-2.5 text-white backdrop-blur-sm transition hover:bg-black/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          {playing ? <Pause size={17} /> : <Play size={17} className="fill-current" />}
        </button>
      )}

      {!failed && item.video_url && (
        <button
          type="button"
          onClick={toggleSound}
          aria-label={muted ? "Unmute video" : "Mute video"}
          className="absolute right-3 top-3 z-10 rounded-full bg-black/45 p-2.5 text-white backdrop-blur-sm transition hover:bg-black/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
        </button>
      )}

      <div className="absolute inset-x-0 bottom-0 z-10 p-4 sm:p-5">
        <p className="line-clamp-2 text-lg font-semibold text-white drop-shadow-md">{item.title}</p>
        {href && (
          isExternal ? (
            <a href={href} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex text-sm font-semibold text-white underline underline-offset-4">
              {item.cta_label || "Discover"}
            </a>
          ) : (
            <Link href={href} className="mt-2 inline-flex text-sm font-semibold text-white underline underline-offset-4">
              {item.cta_label || "Discover"}
            </Link>
          )
        )}
      </div>
    </article>
  );
}

export default function VideoShowcase({ videos }: { videos: ShowcaseVideoItem[] }) {
  const items = videos.filter((item) => item.active && item.video_url).slice(0, 3);
  if (items.length === 0) return null;

  return (
    <section aria-label="LarkTribe video stories" className="w-full">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4 lg:gap-1">
        {items.map((item) => <VideoTile key={item.id} item={item} />)}
      </div>
    </section>
  );
}
