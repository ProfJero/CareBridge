import { youtubeId } from "@/lib/cloudinary";

/**
 * A video on JonnyBee is always one of three things: a YouTube video, a TikTok video, or a
 * short clip uploaded to our Cloudinary cloud. Supabase stores only the id or the link.
 */
export type VideoRef = { kind: "youtube"; id: string } | { kind: "tiktok"; id: string } | { kind: "upload"; url: string };
export type VideoKind = VideoRef["kind"];

const TIKTOK_HOSTS = new Set(["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"]);
const TIKTOK_ID = /^\d{8,25}$/;

function toUrl(input: string) {
  const value = input.trim();
  try {
    return new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
}

/** The numeric id from a full TikTok link (tiktok.com/@user/video/ID, /player/v1/ID, /embed/v2/ID). */
export function tiktokIdFromFullLink(input: string): string | null {
  const url = toUrl(input);
  if (!url || !TIKTOK_HOSTS.has(url.hostname.toLowerCase())) return null;
  const match = url.pathname.match(/^\/(?:@[^/]+\/video|video|player\/v1|embed(?:\/v2)?)\/(\d{8,25})(?:\/|$)/);
  return match?.[1] ?? null;
}

/** Short share links that must be resolved on the server: vm.tiktok.com/…, vt.tiktok.com/…, tiktok.com/t/… */
export function isTikTokShortLink(input: string) {
  const url = toUrl(input);
  if (!url) return false;
  const host = url.hostname.toLowerCase();
  if (host === "vm.tiktok.com" || host === "vt.tiktok.com") return url.pathname.length > 1;
  return (host === "tiktok.com" || host === "www.tiktok.com" || host === "m.tiktok.com") && /^\/t\/[A-Za-z0-9]+\/?$/.test(url.pathname);
}

export function isTikTokHost(hostname: string) {
  return TIKTOK_HOSTS.has(hostname.toLowerCase());
}

export const isTikTokId = (id: string | null | undefined): id is string => Boolean(id && TIKTOK_ID.test(id));

export const tiktokPlayer = (id: string, autoplay = false) =>
  `https://www.tiktok.com/player/v1/${id}?music_info=1&description=1&rel=0${autoplay ? "&autoplay=1" : ""}`;

export const youtubeEmbed = (id: string, autoplay = false) =>
  `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1${autoplay ? "&autoplay=1" : ""}`;

/**
 * products.video_url and stores.video_url hold one link in a fixed form, so the database can check it:
 *   https://www.youtube.com/watch?v=ID · https://www.tiktok.com/player/v1/ID · https://res.cloudinary.com/<our cloud>/video/upload/…
 */
export function refFromUrl(url: string | null | undefined): VideoRef | null {
  if (!url) return null;
  const tiktok = tiktokIdFromFullLink(url);
  if (tiktok) return { kind: "tiktok", id: tiktok };
  if (/youtube\.com|youtu\.be/i.test(url)) {
    const id = youtubeId(url);
    return id ? { kind: "youtube", id } : null;
  }
  return /^https:\/\//.test(url) ? { kind: "upload", url } : null;
}

export function refToUrl(ref: VideoRef | null): string | null {
  if (!ref) return null;
  if (ref.kind === "youtube") return `https://www.youtube.com/watch?v=${ref.id}`;
  if (ref.kind === "tiktok") return `https://www.tiktok.com/player/v1/${ref.id}`;
  return ref.url;
}

/** For tables with separate columns (videos, store_videos). */
export function refFromColumns(row: { youtube_id?: string | null; tiktok_id?: string | null; video_url?: string | null }): VideoRef | null {
  if (row.youtube_id) return { kind: "youtube", id: row.youtube_id };
  if (row.tiktok_id) return { kind: "tiktok", id: row.tiktok_id };
  if (row.video_url) return { kind: "upload", url: row.video_url };
  return null;
}

export function refToColumns(ref: VideoRef) {
  return {
    youtube_id: ref.kind === "youtube" ? ref.id : null,
    tiktok_id: ref.kind === "tiktok" ? ref.id : null,
    video_url: ref.kind === "upload" ? ref.url : null,
  };
}

/** Poster frame of an uploaded Cloudinary video. */
export function uploadPoster(url: string) {
  if (!url.includes("res.cloudinary.com") || !url.includes("/video/upload/")) return "";
  return url.replace("/video/upload/", "/video/upload/so_0.5,w_640,c_limit,q_auto,f_jpg/").replace(/\.[a-z0-9]+(\?.*)?$/i, ".jpg");
}
