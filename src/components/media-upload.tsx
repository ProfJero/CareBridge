import { useRef, useState } from "react";
import { AlertTriangle, Film, ImagePlus, Link2, Loader2, RotateCcw, Trash2, UploadCloud, X } from "lucide-react";
import { toast } from "sonner";
import { Button, controlClass } from "@/components/ui";
import { VideoFrame } from "@/components/video-frame";
import { cdnImage, youtubeId } from "@/lib/cloudinary";
import {
  MAX_VIDEO_BYTES,
  MAX_VIDEO_SECONDS,
  formatMb,
  importImageLink,
  prepareShortVideo,
  uploadImage,
  uploadPreparedVideo,
  type PreparedVideo,
  type VideoStage,
} from "@/lib/media";
import { resolveTikTokLink } from "@/lib/tiktok";
import { isTikTokShortLink, tiktokIdFromFullLink, type VideoKind, type VideoRef } from "@/lib/video-ref";
import { cn } from "@/lib/cn";

const errorText = (error: unknown) => (error instanceof Error ? error.message : "Upload failed. Please try again.");

type Failed = { key: string; label: string; message: string; retry: () => Promise<string> };

/** Multiple product/store photos: uploads go to Cloudinary; pasted links are copied into Cloudinary too. */
export function ImageListInput({
  value,
  onChange,
  folder,
  max = 6,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  folder: string;
  max?: number;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [link, setLink] = useState("");
  const [failed, setFailed] = useState<Failed[]>([]);
  // Uploads finish one after another; keep the latest list so none overwrite each other.
  const latest = useRef(value);
  latest.current = value;

  async function run(jobs: { label: string; task: () => Promise<string> }[]) {
    const room = max - latest.current.length;
    const urls: string[] = [];
    const errors: Failed[] = [];
    for (const job of jobs.slice(0, room)) {
      try {
        setProgress(0);
        urls.push(await job.task());
      } catch (error) {
        errors.push({ key: crypto.randomUUID(), label: job.label, message: errorText(error), retry: job.task });
      }
    }
    setProgress(null);
    if (urls.length) onChange([...latest.current, ...urls].slice(0, max));
    setFailed((prev) => [...prev, ...errors]);
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const picked = Array.from(files).filter((file) => {
      if (file.size <= 40 * 1024 * 1024) return true;
      toast.error(`${file.name} is larger than 40 MB. Please choose a smaller photo.`);
      return false;
    });
    if (input.current) input.current.value = "";
    await run(picked.map((file) => ({ label: file.name, task: () => uploadImage(file, folder, setProgress) })));
  }

  async function addLink() {
    const url = link.trim();
    if (!/^https:\/\//i.test(url)) return toast.error("Paste a full image link starting with https://");
    setLink("");
    await run([{ label: "Photo from link", task: () => importImageLink(url, folder) }]);
  }

  async function retry(item: Failed) {
    setFailed((prev) => prev.filter((f) => f.key !== item.key));
    await run([{ label: item.label, task: item.retry }]);
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {value.map((url, index) => (
          <span key={`${url}-${index}`} className="relative size-20 overflow-hidden rounded-xl border border-line bg-paper">
            <img src={cdnImage(url, 160)} alt="" className="size-full object-cover" />
            {index === 0 ? <span className="absolute bottom-0 left-0 rounded-tr-lg bg-navy px-1.5 text-xs font-semibold text-on-navy">Main</span> : null}
            <button
              type="button"
              onClick={() => onChange(value.filter((_, i) => i !== index))}
              className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-black/60 text-white"
              aria-label="Remove image"
            >
              <X className="size-3.5" />
            </button>
          </span>
        ))}
        {value.length < max ? (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={progress !== null}
            className="grid size-20 place-items-center rounded-xl border-2 border-dashed border-sea/50 bg-mint/40 text-sea"
            aria-label="Upload images"
          >
            {progress !== null ? <span className="text-sm font-bold">{progress}%</span> : <ImagePlus className="size-6" />}
          </button>
        ) : null}
      </div>
      <input ref={input} type="file" accept="image/*,.heic,.heif" multiple className="hidden" onChange={(e) => void onFiles(e.target.files)} />
      {failed.length ? (
        <ul className="grid gap-2" aria-live="polite">
          {failed.map((item) => (
            <li key={item.key} className="flex flex-wrap items-center gap-2 rounded-xl bg-danger-bg px-3 py-2 text-sm text-danger">
              <AlertTriangle className="size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1">
                <strong>{item.label}</strong> didn't upload. {item.message}
              </span>
              <button
                type="button"
                onClick={() => void retry(item)}
                disabled={progress !== null}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-white px-2.5 font-bold text-danger ring-1 ring-danger/30"
              >
                <RotateCcw className="size-3.5" aria-hidden /> Try again
              </button>
              <button type="button" onClick={() => setFailed((prev) => prev.filter((f) => f.key !== item.key))} className="grid size-8 place-items-center rounded-lg" aria-label="Dismiss">
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {value.length < max ? (
        <>
          <p className="text-sm text-muted">Any photo or screenshot from your phone gallery works. We resize it for you.</p>
          <div className="flex gap-2">
            <label className="flex min-w-0 flex-1 items-center gap-2">
              <Link2 className="size-4 shrink-0 text-faint" aria-hidden />
              <input className={controlClass} value={link} onChange={(e) => setLink(e.target.value)} placeholder="…or paste an image link" aria-label="Image link" />
            </label>
            <Button tone="secondary" onClick={() => void addLink()} disabled={!link.trim() || progress !== null}>
              Add
            </Button>
          </div>
        </>
      ) : null}
    </div>
  );
}

export function SingleImageInput({ value, onChange, folder, label }: { value: string | null; onChange: (url: string | null) => void; folder: string; label: string }) {
  return (
    <div>
      <p className="mb-2 text-base font-semibold text-ink">{label}</p>
      <ImageListInput value={value ? [value] : []} onChange={(urls) => onChange(urls[0] ?? null)} folder={folder} max={1} />
    </div>
  );
}

/**
 * Upload a short video from the phone to Cloudinary (2 MB max, up to a minute). Large clips are
 * shrunk in the browser first; if one is still over 2 MB, the seller is pointed to YouTube/TikTok.
 */
export function ShortVideoInput({
  onUploaded,
  folder,
  label = "Choose a video from your gallery",
}: {
  onUploaded: (url: string, seconds: number) => void;
  folder: string;
  label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [stage, setStage] = useState<VideoStage | null>(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState<PreparedVideo | null>(null);

  async function send(video: PreparedVideo) {
    setError("");
    setStage("uploading");
    setProgress(0);
    try {
      const result = await uploadPreparedVideo(video, folder, setProgress);
      setReady(null);
      onUploaded(result.url, result.duration ?? Math.round(video.seconds));
      toast.success("Video uploaded");
    } catch (err) {
      setReady(video); // keep the shrunk clip so "Try again" doesn't redo the work
      setError(errorText(err));
    } finally {
      setProgress(null);
      setStage(null);
    }
  }

  async function onFile(file: File | undefined) {
    if (input.current) input.current.value = "";
    if (!file) return;
    setError("");
    setReady(null);
    setProgress(0);
    try {
      const prepared = await prepareShortVideo(file, setProgress, setStage);
      await send(prepared);
    } catch (err) {
      setError(errorText(err));
      setProgress(null);
      setStage(null);
    }
  }

  const busy = progress !== null;
  const busyLabel =
    stage === "shrinking" ? `Making your video smaller… ${progress ?? 0}%` : stage === "checking" ? "Checking your video…" : `Uploading… ${progress ?? 0}%`;

  return (
    <div className="grid gap-2">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className="grid place-items-center gap-1 rounded-xl border-2 border-dashed border-sea/50 bg-mint/40 px-4 py-5 text-center"
      >
        {busy ? <Loader2 className="size-7 animate-spin text-sea" aria-hidden /> : <Film className="size-7 text-sea" aria-hidden />}
        <span className="font-semibold text-ink" aria-live="polite">
          {busy ? busyLabel : label}
        </span>
        <span className="text-sm text-muted">
          {stage === "shrinking"
            ? "Keep this page open — this takes about as long as the video."
            : `Up to ${MAX_VIDEO_SECONDS} seconds · ${formatMb(MAX_VIDEO_BYTES)} max after we shrink it`}
        </span>
      </button>
      <input ref={input} type="file" accept="video/*,.mov,.3gp" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
      {error ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-danger-bg px-3 py-2 text-sm text-danger" role="alert">
          <span className="min-w-0 flex-1">{error}</span>
          {ready ? (
            <button type="button" onClick={() => void send(ready)} disabled={busy} className="inline-flex h-8 items-center gap-1 rounded-lg bg-white px-2.5 font-bold ring-1 ring-danger/30">
              <RotateCcw className="size-3.5" aria-hidden /> Try again
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

const KINDS: { id: VideoKind; label: string }[] = [
  { id: "upload", label: "Upload" },
  { id: "youtube", label: "YouTube" },
  { id: "tiktok", label: "TikTok" },
];

/** Turn a pasted YouTube or TikTok link into a video reference (short TikTok links are resolved on the server). */
export async function videoRefFromLink(kind: "youtube" | "tiktok", link: string): Promise<VideoRef> {
  const value = link.trim();
  if (!value) throw new Error(kind === "youtube" ? "Paste a YouTube link." : "Paste a TikTok link.");
  if (kind === "youtube") {
    const id = youtubeId(value);
    if (!id) throw new Error("That isn't a YouTube video link. Copy it from YouTube's Share button, e.g. https://youtu.be/…");
    return { kind: "youtube", id };
  }
  const full = tiktokIdFromFullLink(value);
  if (full) return { kind: "tiktok", id: full };
  if (!isTikTokShortLink(value)) {
    throw new Error("That isn't a TikTok video link. In TikTok, open the video, tap Share → Copy link, and paste it here.");
  }
  const result = await resolveTikTokLink({ data: { url: value } });
  if (!result.id) throw new Error(result.error ?? "We couldn't find a TikTok video at that link.");
  return { kind: "tiktok", id: result.id };
}

/**
 * Pick a video three ways: upload a short clip (Cloudinary), or paste a YouTube or TikTok link.
 * Used everywhere a video can be added.
 */
export function VideoSourceInput({
  value,
  onChange,
  folder,
  uploadLabel,
}: {
  value: VideoRef | null;
  onChange: (next: VideoRef | null, meta?: { seconds?: number }) => void;
  folder: string;
  uploadLabel?: string;
}) {
  const [kind, setKind] = useState<VideoKind>(value?.kind ?? "upload");
  const [link, setLink] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");

  async function useLink() {
    if (kind === "upload") return;
    setError("");
    setChecking(true);
    try {
      onChange(await videoRefFromLink(kind, link));
      setLink("");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setChecking(false);
    }
  }

  if (value) {
    return (
      <div className="grid gap-2">
        <div className="overflow-hidden rounded-xl border border-line bg-black">
          <VideoFrame video={value} rounded={false} />
        </div>
        <div className="flex gap-2">
          <Button tone="secondary" className="h-10 flex-1 text-sm" onClick={() => onChange(null)}>
            <UploadCloud className="size-4" aria-hidden /> Change video
          </Button>
          <Button tone="secondary" className="h-10 text-sm text-danger" onClick={() => onChange(null)}>
            <Trash2 className="size-4" aria-hidden /> Remove
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-2">
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-paper p-1" role="radiogroup" aria-label="Video source">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            role="radio"
            aria-checked={kind === k.id}
            onClick={() => {
              setKind(k.id);
              setError("");
            }}
            className={cn("inline-flex h-10 items-center justify-center rounded-lg text-sm font-bold", kind === k.id ? "bg-white text-sea-2 shadow-sm" : "text-muted")}
          >
            {k.label}
          </button>
        ))}
      </div>
      {kind === "upload" ? (
        <ShortVideoInput folder={folder} label={uploadLabel} onUploaded={(url, seconds) => onChange({ kind: "upload", url }, { seconds })} />
      ) : (
        <div className="grid gap-2">
          <div className="flex gap-2">
            <input
              className={controlClass}
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void useLink();
                }
              }}
              placeholder={kind === "youtube" ? "https://youtu.be/…" : "https://vm.tiktok.com/…"}
              inputMode="url"
              aria-label={kind === "youtube" ? "YouTube link" : "TikTok link"}
            />
            <Button tone="secondary" onClick={() => void useLink()} disabled={!link.trim() || checking}>
              {checking ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null} Use link
            </Button>
          </div>
          <p className="text-sm text-muted">{kind === "youtube" ? "Any length. Copy the link from YouTube's Share button." : "Any length. In TikTok tap Share → Copy link."}</p>
        </div>
      )}
      {error ? (
        <p className="rounded-xl bg-danger-bg px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
