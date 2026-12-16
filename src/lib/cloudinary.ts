import { CLOUDINARY } from "@/lib/config";

export const cloudinaryReady = () => Boolean(CLOUDINARY.cloudName && CLOUDINARY.uploadPreset);

export type UploadResult = { url: string; publicId: string; duration?: number; thumbnail?: string; bytes?: number };

const FRIENDLY_ERRORS: [RegExp, string, string][] = [
  // [pattern, message for photos, message for videos]
  [/file size too large|too large|exceeds/i, "That photo is too large. Please choose a smaller one.", "That video is too large. Put it on YouTube or TikTok and paste the link instead."],
  [/invalid image|invalid video|unsupported|not allowed|format/i, "This photo couldn't be read. Please choose another photo (JPG, PNG, WebP or HEIC) or a screenshot.", "This video couldn't be read. Try an MP4 video from your camera, or paste a YouTube or TikTok link."],
  [/preset/i, "Uploads are not set up correctly. Please tell the JonnyBee team.", "Uploads are not set up correctly. Please tell the JonnyBee team."],
];

/**
 * Unsigned upload straight from the browser to our Cloudinary cloud, with progress.
 * `file` can be a File/Blob, or an https link that Cloudinary fetches itself (pasted image links).
 * Every photo and video on JonnyBee is stored here; Supabase keeps only the link.
 */
export function uploadToCloudinary(
  file: Blob | string,
  kind: "image" | "video",
  folder: string,
  onProgress?: (percent: number) => void,
  fileName?: string,
): Promise<UploadResult> {
  if (!cloudinaryReady()) {
    return Promise.reject(new Error("Uploads are switched off right now. Please try again later or contact the JonnyBee team."));
  }
  const form = new FormData();
  if (typeof file === "string") form.append("file", file);
  else form.append("file", file, fileName ?? (file instanceof File ? file.name : "upload"));
  form.append("upload_preset", CLOUDINARY.uploadPreset);
  form.append("folder", `jonnybee/${folder}`);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${CLOUDINARY.cloudName}/${kind}/upload`);
    xhr.timeout = 180_000;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText) as {
          secure_url?: string;
          public_id?: string;
          duration?: number;
          bytes?: number;
          error?: { message?: string };
        };
        if (xhr.status >= 200 && xhr.status < 300 && body.secure_url) {
          resolve({
            url: body.secure_url,
            publicId: body.public_id ?? "",
            duration: body.duration ? Math.round(body.duration) : undefined,
            bytes: body.bytes,
            thumbnail: kind === "video" ? body.secure_url.replace(/\.[a-z0-9]+$/i, ".jpg") : undefined,
          });
        } else {
          const raw = body.error?.message ?? "";
          const match = FRIENDLY_ERRORS.find(([re]) => re.test(raw));
          const friendly = match ? match[kind === "image" ? 1 : 2] : undefined;
          reject(new Error(friendly ?? `Upload failed${raw ? ` (${raw})` : ""}. Please try again.`));
        }
      } catch {
        reject(new Error("Upload failed. Please try again."));
      }
    };
    xhr.onerror = () => reject(new Error("No connection to the upload service. Check your internet and try again."));
    xhr.ontimeout = () => reject(new Error("The upload took too long. Check your internet and try again."));
    xhr.send(form);
  });
}

/** True for links to files in our own Cloudinary cloud (the only uploads the database accepts). */
export function isOwnCloudinary(url: string | null | undefined, kind?: "image" | "video") {
  if (!url || !CLOUDINARY.cloudName) return false;
  return url.startsWith(`https://res.cloudinary.com/${CLOUDINARY.cloudName}/${kind ?? ""}`);
}

/** Ask Cloudinary for a resized, auto-format version of an image it hosts. */
export function cdnImage(url: string | null | undefined, width = 600) {
  if (!url) return "";
  if (!url.includes("res.cloudinary.com") || !url.includes("/upload/")) return url;
  return url.replace("/upload/", `/upload/f_auto,q_auto,c_limit,w_${width}/`);
}

export function youtubeId(input: string): string | null {
  const value = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.hostname.includes("youtu.be")) return url.pathname.slice(1, 12) || null;
    if (url.hostname.includes("youtube.com")) {
      const v = url.searchParams.get("v");
      if (v) return v.slice(0, 11);
      const match = url.pathname.match(/\/(embed|shorts|live)\/([A-Za-z0-9_-]{11})/);
      if (match) return match[2] ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

export const ytThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
