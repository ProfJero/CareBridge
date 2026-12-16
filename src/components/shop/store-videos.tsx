import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Clapperboard, Play, ShoppingBag } from "lucide-react";
import { Modal } from "@/components/ui";
import { ytThumb } from "@/lib/cloudinary";
import { must, sb } from "@/lib/supabase";
import type { StoreVideo } from "@/lib/types";
import { cn } from "@/lib/cn";

export const STORE_VIDEO_SELECT = "*, product:products(id,title)";

/** Published videos of one shop, or only those linked to one product. */
export function useStoreVideos({ storeId, productId }: { storeId?: string; productId?: string }) {
  return useQuery({
    queryKey: ["store-videos", storeId ?? null, productId ?? null],
    enabled: Boolean(storeId || productId),
    queryFn: async () => {
      let query = sb().from("store_videos").select(STORE_VIDEO_SELECT).eq("published", true).order("created_at", { ascending: false }).limit(50);
      if (storeId) query = query.eq("store_id", storeId);
      if (productId) query = query.eq("product_id", productId);
      return must(await query) as StoreVideo[];
    },
  });
}

/** A preview frame: YouTube's thumbnail, or the first moments of an uploaded clip. */
export function StoreVideoThumb({ video, className }: { video: StoreVideo; className?: string }) {
  if (video.youtube_id)
    return (
      <img
        src={ytThumb(video.youtube_id)}
        alt=""
        loading="lazy"
        onError={(e) => (e.currentTarget.style.visibility = "hidden")}
        className={cn("size-full object-cover", className)}
      />
    );
  if (video.video_url) return <video src={`${video.video_url}#t=0.5`} muted playsInline preload="metadata" className={cn("size-full object-cover", className)} aria-hidden tabIndex={-1} />;
  return null;
}

export function StoreVideoPlayer({ video }: { video: StoreVideo }) {
  if (video.youtube_id) {
    return (
      <iframe
        className="aspect-video w-full rounded-2xl bg-black"
        src={`https://www.youtube-nocookie.com/embed/${video.youtube_id}?rel=0&modestbranding=1&autoplay=1&playsinline=1`}
        title={video.title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      />
    );
  }
  return <video className="max-h-[70vh] w-full rounded-2xl bg-black" src={video.video_url ?? undefined} controls autoPlay playsInline />;
}

function StoreVideoCard({ video, onPlay, showProduct }: { video: StoreVideo; onPlay: () => void; showProduct: boolean }) {
  return (
    <button type="button" onClick={onPlay} className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-card text-left transition-shadow hover:shadow-md">
      <span className="relative block aspect-video overflow-hidden bg-navy">
        <StoreVideoThumb video={video} className="transition-transform duration-300 group-hover:scale-[1.03]" />
        <span className="absolute inset-0 grid place-items-center bg-navy/20 transition-colors group-hover:bg-navy/35">
          <span className="grid size-12 place-items-center rounded-full bg-white/95 text-sea shadow-lg">
            <Play className="ml-0.5 size-5 fill-current" aria-hidden />
          </span>
        </span>
      </span>
      <span className="flex flex-1 flex-col p-3 sm:p-4">
        <span className="line-clamp-2 text-base leading-snug font-semibold text-ink">{video.title}</span>
        {showProduct && video.product ? (
          <span className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-sea">
            <ShoppingBag className="size-3.5 shrink-0" aria-hidden /> <span className="line-clamp-1">{video.product.title}</span>
          </span>
        ) : null}
      </span>
    </button>
  );
}

/** Grid of a shop's videos; tapping one plays it in a dialog with a link to the product. */
export function StoreVideoGrid({ videos, showProduct = true, columns = "grid-cols-2 md:grid-cols-3 xl:grid-cols-4" }: { videos: StoreVideo[]; showProduct?: boolean; columns?: string }) {
  const [playing, setPlaying] = useState<StoreVideo | null>(null);
  return (
    <>
      <div className={cn("grid gap-3 sm:gap-4", columns)}>
        {videos.map((video) => (
          <StoreVideoCard key={video.id} video={video} onPlay={() => setPlaying(video)} showProduct={showProduct} />
        ))}
      </div>
      <Modal open={Boolean(playing)} onClose={() => setPlaying(null)} title={playing?.title ?? "Video"} wide>
        {playing ? (
          <div className="grid gap-3">
            <StoreVideoPlayer video={playing} />
            {playing.description ? <p className="text-base whitespace-pre-line text-muted">{playing.description}</p> : null}
            {showProduct && playing.product ? (
              <Link
                to="/shop/product/$id"
                params={{ id: playing.product.id }}
                onClick={() => setPlaying(null)}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-sea px-4 font-bold text-white"
              >
                <ShoppingBag className="size-4" aria-hidden /> View {playing.product.title}
              </Link>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </>
  );
}

export function NoVideosYet({ owner }: { owner: boolean }) {
  return (
    <div className="grid place-items-center gap-2 rounded-2xl border border-dashed border-line bg-paper px-5 py-10 text-center">
      <Clapperboard className="size-8 text-faint" aria-hidden />
      <p className="text-lg font-semibold text-ink">{owner ? "Show your products in action" : "No videos yet"}</p>
      <p className="max-w-md text-base text-muted">
        {owner ? "Post short videos of your products. Customers see them here and on each product's page." : "This shop hasn't posted any videos yet."}
      </p>
      {owner ? (
        <Link to="/sell" search={{ tab: "videos" }} className="mt-2 inline-flex h-11 items-center rounded-xl bg-sea px-4 font-bold text-white">
          Add a video
        </Link>
      ) : null}
    </div>
  );
}
