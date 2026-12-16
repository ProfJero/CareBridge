import { Play } from "lucide-react";
import { ytThumb } from "@/lib/cloudinary";
import { tiktokPlayer, uploadPoster, youtubeEmbed, type VideoRef } from "@/lib/video-ref";
import { cn } from "@/lib/cn";

/** TikTok-style mark drawn in SVG (no brand image is loaded). */
export function TikTokMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.5 3h-3.1v12.4a2.59 2.59 0 1 1-2.59-2.59c.27 0 .53.04.77.12V9.77a5.73 5.73 0 0 0-.77-.05 5.7 5.7 0 1 0 5.69 5.69V9.01a7.34 7.34 0 0 0 4.3 1.38V7.3a4.28 4.28 0 0 1-3.2-1.48z" />
    </svg>
  );
}

/**
 * Plays any JonnyBee video: YouTube (16:9), TikTok (portrait, sized to fit small phones) or an
 * uploaded clip from our Cloudinary cloud.
 */
export function VideoFrame({ video, title = "Video", autoplay = false, rounded = true }: { video: VideoRef; title?: string; autoplay?: boolean; rounded?: boolean }) {
  const r = rounded ? "rounded-2xl" : "";
  if (video.kind === "youtube") {
    return (
      <iframe
        className={cn("aspect-video w-full bg-black", r)}
        src={youtubeEmbed(video.id, autoplay)}
        title={title}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      />
    );
  }
  if (video.kind === "tiktok") {
    return (
      <div className={cn("flex justify-center bg-black", r)}>
        <iframe
          // Portrait 9:16, never wider than the screen or taller than ~80% of it.
          style={{ width: "min(100%, 340px, calc(80svh * 9 / 16))" }}
          className="aspect-[9/16] bg-black"
          src={tiktokPlayer(video.id, autoplay)}
          title={title}
          loading="lazy"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }
  return (
    <video
      className={cn("max-h-[75svh] w-full bg-black", r)}
      src={video.url}
      poster={uploadPoster(video.url) || undefined}
      controls
      autoPlay={autoplay}
      playsInline
      preload="metadata"
    />
  );
}

/** A preview frame for cards and lists. */
export function VideoThumb({ video, className }: { video: VideoRef; className?: string }) {
  if (video.kind === "youtube") {
    return (
      <img
        src={ytThumb(video.id)}
        alt=""
        loading="lazy"
        onError={(e) => (e.currentTarget.style.visibility = "hidden")}
        className={cn("size-full object-cover", className)}
      />
    );
  }
  if (video.kind === "tiktok") {
    return (
      <span className={cn("grid size-full place-items-center bg-[#111] text-white", className)}>
        <span className="flex items-center gap-1.5 text-sm font-bold">
          <TikTokMark className="size-6" /> TikTok
        </span>
      </span>
    );
  }
  const poster = uploadPoster(video.url);
  return poster ? (
    <img src={poster} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = "hidden")} className={cn("size-full object-cover", className)} />
  ) : (
    <video src={`${video.url}#t=0.5`} muted playsInline preload="metadata" className={cn("size-full object-cover", className)} aria-hidden tabIndex={-1} />
  );
}

export function PlayBadge({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <span className={cn("grid place-items-center rounded-full bg-white/95 text-sea shadow-lg", size === "sm" ? "size-9" : "size-12")}>
      <Play className={cn("ml-0.5 fill-current", size === "sm" ? "size-4" : "size-5")} aria-hidden />
    </span>
  );
}
