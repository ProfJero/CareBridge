import { cloudinaryReady, uploadToCloudinary } from "@/lib/cloudinary";
import { sb } from "@/lib/supabase";

/** Short product videos: small enough to load fast on mobile data. */
export const MAX_VIDEO_BYTES = 3 * 1024 * 1024;
export const MAX_VIDEO_SECONDS = 60;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
/** Phone videos up to this size are shrunk in the browser instead of being rejected. */
export const MAX_SOURCE_VIDEO_BYTES = 200 * 1024 * 1024;

export const formatMb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const IMAGE_EXT = /\.(jpe?g|jfif|png|webp|gif|heic|heif|avif|bmp)$/i;
const VIDEO_TYPES: Record<string, string> = { mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", "3gp": "video/3gpp", "3gpp": "video/3gpp" };

const extOf = (name: string) => (name.split(".").pop() ?? "").toLowerCase();

/** Some phones and apps (WhatsApp, file managers) hand over files with no type; fall back to the file name. */
export const isImageFile = (file: File) => file.type.startsWith("image/") || IMAGE_EXT.test(file.name);
export const videoTypeOf = (file: File) => {
  const fromName = VIDEO_TYPES[extOf(file.name)];
  if (file.type === "video/x-m4v") return "video/mp4";
  if (Object.values(VIDEO_TYPES).includes(file.type)) return file.type;
  return fromName ?? (file.type.startsWith("video/") ? file.type : "");
};

async function currentUserId() {
  const { data } = await sb().auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error("Please sign in to upload files.");
  return id;
}

/** Upload to the public Supabase "media" bucket under the user's own folder. */
async function uploadToSupabase(file: Blob, folder: string, ext: string, contentType: string) {
  const uid = await currentUserId();
  const path = `${uid}/${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb().storage.from("media").upload(path, file, { contentType, cacheControl: "31536000", upsert: false });
  if (error) {
    if (/exceeded|too large|payload/i.test(error.message)) throw new Error("That file is too large. Please keep it under 3 MB.");
    if (/mime|type/i.test(error.message)) throw new Error("This file type can't be uploaded. Please choose a photo or an MP4 video.");
    throw new Error(error.message);
  }
  return sb().storage.from("media").getPublicUrl(path).data.publicUrl;
}

// ───────────────────────── photos ─────────────────────────

type Decoded = { source: CanvasImageSource; width: number; height: number; done: () => void };

/** Decode any photo the browser can read: gallery pictures, screenshots, WhatsApp images, iPhone photos on Safari. */
async function decodeImage(file: Blob): Promise<Decoded> {
  try {
    const bitmap = await createImageBitmap(file);
    return { source: bitmap, width: bitmap.width, height: bitmap.height, done: () => bitmap.close() };
  } catch {
    // Fall through to <img>, which can read formats createImageBitmap can't on some browsers.
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error(
      "This photo's format can't be opened here (often an iPhone HEIC photo). Take a screenshot of it, or set the camera to “Most Compatible”, then try again.",
    );
  }
  return { source: img, width: img.naturalWidth, height: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Resize and re-encode a photo in the browser so it always uploads: WebP where the browser
 * can encode it, otherwise JPEG (every browser). Steps down size and quality until it fits.
 */
export async function prepareImage(file: File): Promise<{ blob: Blob; ext: string; type: string }> {
  // Small GIFs keep their animation.
  if ((file.type === "image/gif" || extOf(file.name) === "gif") && file.size <= MAX_IMAGE_BYTES) return { blob: file, ext: "gif", type: "image/gif" };
  const decoded = await decodeImage(file);
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser could not process this photo.");
    for (const maxSide of [1600, 1280, 960]) {
      const scale = Math.min(1, maxSide / Math.max(decoded.width, decoded.height));
      canvas.width = Math.max(1, Math.round(decoded.width * scale));
      canvas.height = Math.max(1, Math.round(decoded.height * scale));
      ctx.fillStyle = "#ffffff"; // transparent screenshots/PNGs get a white background in JPEG
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.82, 0.7]) {
        const webp = await canvasBlob(canvas, "image/webp", quality);
        if (webp && webp.type === "image/webp" && webp.size <= MAX_IMAGE_BYTES) return { blob: webp, ext: "webp", type: "image/webp" };
        const jpeg = await canvasBlob(canvas, "image/jpeg", quality);
        if (jpeg && jpeg.size <= MAX_IMAGE_BYTES) return { blob: jpeg, ext: "jpg", type: "image/jpeg" };
      }
    }
    throw new Error(`${file.name} is too large even after resizing. Please choose a smaller photo.`);
  } finally {
    decoded.done();
  }
}

export async function uploadImage(file: File, folder: string, onProgress?: (n: number) => void): Promise<string> {
  if (!isImageFile(file)) throw new Error(`${file.name} is not a photo. Choose a picture or screenshot from your gallery.`);
  if (cloudinaryReady() && file.type.startsWith("image/")) return (await uploadToCloudinary(file, "image", folder, onProgress)).url;
  onProgress?.(10);
  const { blob, ext, type } = await prepareImage(file);
  onProgress?.(40);
  const url = await uploadToSupabase(blob, folder, ext, type);
  onProgress?.(100);
  return url;
}

// ───────────────────────── videos ─────────────────────────

/** Read a video's length without uploading it. */
export function videoDuration(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const el = document.createElement("video");
    el.preload = "metadata";
    el.muted = true;
    el.onloadedmetadata = () => {
      // Some phone recordings report Infinity until seeked; nudge to get the real length.
      if (el.duration === Infinity) {
        el.currentTime = 1e7;
        el.ontimeupdate = () => {
          el.ontimeupdate = null;
          URL.revokeObjectURL(url);
          resolve(Number.isFinite(el.duration) ? el.duration : 0);
        };
        return;
      }
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(el.duration) ? el.duration : 0);
    };
    el.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(0);
    };
    el.src = url;
  });
}

export function canShrinkVideo() {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement.prototype.captureStream === "function";
}

function recorderType() {
  const options = ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  return options.find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
}

/**
 * Re-record a phone video at a lower size so it fits under 3 MB. Plays the clip into a
 * canvas (max 854px wide) and records it with a bitrate picked from its length. Takes about
 * as long as the video itself; the page must stay open.
 */
export async function shrinkVideo(file: File, onProgress?: (n: number) => void): Promise<{ blob: Blob; type: string; ext: string }> {
  if (!canShrinkVideo()) throw new Error("This browser can't shrink videos. Record a shorter clip (10–20 seconds) or use a lower video quality.");
  const type = recorderType();
  if (!type) throw new Error("This browser can't shrink videos. Record a shorter clip or use a lower video quality.");

  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.src = url;
  video.playsInline = true;
  video.preload = "auto";
  video.volume = 0.0001; // nearly silent but not muted, so the sound track can still be recorded
  Object.assign(video.style, { position: "fixed", left: "-10px", top: "0", width: "2px", height: "2px", opacity: "0", pointerEvents: "none" });
  document.body.appendChild(video);

  const cleanup: (() => void)[] = [() => video.remove(), () => URL.revokeObjectURL(url)];
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("This video can't be opened in the browser. Try an MP4 video from your camera."));
    });
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 30;
    if (duration > MAX_VIDEO_SECONDS) throw new Error(`This video is ${Math.round(duration)} seconds long. Please choose a clip under ${MAX_VIDEO_SECONDS} seconds.`);

    const scale = Math.min(1, 854 / Math.max(video.videoWidth || 854, video.videoHeight || 480));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(2, Math.round(((video.videoWidth || 854) * scale) / 2) * 2);
    canvas.height = Math.max(2, Math.round(((video.videoHeight || 480) * scale) / 2) * 2);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser could not process this video.");

    const stream = canvas.captureStream(24);
    // Sound: from the element's own stream where supported (Chrome/Android), else via Web Audio.
    const withCapture = video as HTMLVideoElement & { captureStream?: () => MediaStream; mozCaptureStream?: () => MediaStream };
    const elementStream = withCapture.captureStream?.() ?? withCapture.mozCaptureStream?.();
    if (elementStream) {
      elementStream.getAudioTracks().forEach((t) => stream.addTrack(t));
    } else if (typeof AudioContext !== "undefined") {
      const audio = new AudioContext();
      const dest = audio.createMediaStreamDestination();
      audio.createMediaElementSource(video).connect(dest);
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
      cleanup.push(() => void audio.close());
    }

    // ~2.6 MB budget leaves headroom for container overhead and encoder overshoot.
    const budgetBits = 2.6 * 1024 * 1024 * 8;
    const audioBits = stream.getAudioTracks().length ? 48_000 : 0;
    const videoBits = Math.max(120_000, Math.min(1_200_000, Math.floor(budgetBits / duration) - audioBits));
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: videoBits, audioBitsPerSecond: audioBits || undefined });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const stopped = new Promise<void>((resolve) => (recorder.onstop = () => resolve()));

    let frame = 0;
    const draw = () => {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      onProgress?.(Math.min(99, Math.round((video.currentTime / duration) * 100)));
      if (!video.ended && !video.paused) frame = requestAnimationFrame(draw);
    };
    cleanup.push(() => cancelAnimationFrame(frame));

    try {
      await video.play();
    } catch {
      video.muted = true; // autoplay rules: fall back to recording without sound
      await video.play();
    }
    recorder.start(1000);
    draw();
    await new Promise<void>((resolve) => (video.onended = () => resolve()));
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    recorder.stop();
    await stopped;
    stream.getTracks().forEach((t) => t.stop());

    const base = type.split(";")[0];
    const blob = new Blob(chunks, { type: base });
    if (blob.size > MAX_VIDEO_BYTES) throw new Error("This video is still larger than 3 MB after shrinking. Please choose a shorter clip.");
    onProgress?.(100);
    return { blob, type: base, ext: base === "video/mp4" ? "mp4" : "webm" };
  } finally {
    cleanup.reverse().forEach((fn) => fn());
  }
}

/** Checks a video before upload. Returns whether it needs shrinking. */
export async function checkShortVideo(file: File) {
  const type = videoTypeOf(file);
  if (!type) throw new Error(`${file.name} is not a video. Choose a video from your gallery (MP4, MOV, WebM or 3GP).`);
  if (file.size > MAX_SOURCE_VIDEO_BYTES) throw new Error(`This video is ${formatMb(file.size)}. Please choose a shorter clip.`);
  const seconds = await videoDuration(file);
  if (seconds > MAX_VIDEO_SECONDS) throw new Error(`This video is ${Math.round(seconds)} seconds long. Keep product videos under ${MAX_VIDEO_SECONDS} seconds.`);
  return { type, seconds, needsShrink: file.size > MAX_VIDEO_BYTES };
}

export type VideoStage = "checking" | "shrinking" | "uploading";

export async function uploadShortVideo(
  file: File,
  folder: string,
  onProgress?: (n: number) => void,
  onStage?: (stage: VideoStage) => void,
): Promise<string> {
  onStage?.("checking");
  const { type, needsShrink } = await checkShortVideo(file);
  let blob: Blob = file;
  let contentType = type;
  let ext = Object.entries(VIDEO_TYPES).find(([, t]) => t === type)?.[0] ?? "mp4";
  if (needsShrink) {
    onStage?.("shrinking");
    const shrunk = await shrinkVideo(file, onProgress);
    blob = shrunk.blob;
    contentType = shrunk.type;
    ext = shrunk.ext;
  } else if (cloudinaryReady()) {
    onStage?.("uploading");
    return (await uploadToCloudinary(file, "video", folder, onProgress)).url;
  }
  onStage?.("uploading");
  onProgress?.(20);
  const url = await uploadToSupabase(blob, folder, ext, contentType);
  onProgress?.(100);
  return url;
}
