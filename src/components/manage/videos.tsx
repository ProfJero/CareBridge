import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Film, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/manage/kit";
import { videoThumb } from "@/components/video-player";
import { Button, EmptyState, ErrorNote, Field, Modal, Spinner, StatusPill, controlClass } from "@/components/ui";
import { VideoSourceInput } from "@/components/media-upload";
import { refFromColumns, refToColumns, uploadPoster, type VideoRef } from "@/lib/video-ref";
import { errText, must, sb } from "@/lib/supabase";
import type { Video } from "@/lib/types";
import { LANGUAGE_LABEL, TUTORIAL_TOPICS } from "@/lib/tutorials";

const VIDEO_CATEGORIES = ["Care tips", "Caregiver training", "Elderly care", "Health & nutrition", "Our stories", "Products"];

function VideoForm({ video, onDone }: { video: Video | null; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [ref, setRef] = useState<VideoRef | null>(video ? refFromColumns(video) : null);
  const [duration, setDuration] = useState<number | null>(video?.duration_seconds ?? null);
  const [title, setTitle] = useState(video?.title ?? "");
  const [description, setDescription] = useState(video?.description ?? "");
  const [category, setCategory] = useState(video?.category ?? VIDEO_CATEGORIES[0]!);
  const [published, setPublished] = useState(video?.published ?? true);
  const [featured, setFeatured] = useState(video?.featured ?? false);
  const [isTutorial, setIsTutorial] = useState(video?.is_tutorial ?? false);
  const [language, setLanguage] = useState<"en" | "tw">(video?.language ?? "en");
  const [topic, setTopic] = useState<string>(video?.topic || TUTORIAL_TOPICS[0]);
  const [sort, setSort] = useState(String(video?.sort ?? 0));
  const [error, setError] = useState("");

  const save = useMutation({
    mutationFn: async () => {
      if (!ref) throw new Error("Add a video: upload one, or paste a YouTube or TikTok link.");
      if (title.trim().length < 2) throw new Error("Give the video a title.");
      const uploaded = ref.kind === "upload";
      const row = {
        title: title.trim(),
        description: description.trim(),
        category,
        source: uploaded ? ("cloudinary" as const) : ref.kind,
        ...refToColumns(ref),
        thumbnail_url: uploaded ? uploadPoster(ref.url) || null : null,
        duration_seconds: uploaded ? duration : null,
        published,
        featured,
        is_tutorial: isTutorial,
        language,
        topic: isTutorial ? topic : "",
        sort: Number(sort) || 0,
      };
      if (video) must(await sb().from("videos").update(row).eq("id", video.id));
      else must(await sb().from("videos").insert(row));
    },
    onSuccess: () => {
      toast.success(video ? "Video updated" : "Video added");
      void queryClient.invalidateQueries({ queryKey: ["videos"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-videos"] });
      onDone();
    },
    onError: (err) => setError(errText(err)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    save.mutate();
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <VideoSourceInput
        value={ref}
        folder="videos"
        uploadLabel="Choose a video file"
        onChange={(next, meta) => {
          setRef(next);
          setDuration(meta?.seconds ?? null);
        }}
      />
      <Field label="Title">
        <input className={controlClass} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} />
      </Field>
      <Field label="Description (optional)">
        <textarea className={`${controlClass} h-24 py-3`} value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      <Field label="Category">
        <select className={controlClass} value={category} onChange={(e) => setCategory(e.target.value)}>
          {[...new Set([...VIDEO_CATEGORIES, category])].map((c) => <option key={c}>{c}</option>)}
        </select>
      </Field>
      <div className="grid gap-3 rounded-xl border border-line bg-paper p-4">
        <label className="flex items-center gap-2 font-semibold">
          <input type="checkbox" className="size-5 accent-sea" checked={isTutorial} onChange={(e) => setIsTutorial(e.target.checked)} />
          This is a how-to tutorial (shows on the Tutorials page)
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Language">
            <select className={controlClass} value={language} onChange={(e) => setLanguage(e.target.value as "en" | "tw")}>
              <option value="en">English</option>
              <option value="tw">Twi</option>
            </select>
          </Field>
          {isTutorial ? (
            <>
              <Field label="Topic">
                <select className={controlClass} value={topic} onChange={(e) => setTopic(e.target.value)}>
                  {TUTORIAL_TOPICS.map((t) => <option key={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Order" hint="Lower shows first">
                <input className={controlClass} value={sort} onChange={(e) => setSort(e.target.value)} inputMode="numeric" />
              </Field>
            </>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap gap-6">
        <label className="flex items-center gap-2 font-semibold"><input type="checkbox" className="size-5 accent-sea" checked={published} onChange={(e) => setPublished(e.target.checked)} /> Published</label>
        <label className="flex items-center gap-2 font-semibold"><input type="checkbox" className="size-5 accent-sea" checked={featured} onChange={(e) => setFeatured(e.target.checked)} /> Featured</label>
      </div>
      <ErrorNote>{error}</ErrorNote>
      <div className="flex justify-end gap-2">
        <Button tone="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : video ? "Save video" : "Add video"}</Button>
      </div>
    </form>
  );
}

export function VideoManager() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Video | null | "new">(null);
  const videos = useQuery({
    queryKey: ["admin-videos"],
    queryFn: async () => must(await sb().from("videos").select("*").order("created_at", { ascending: false })) as Video[],
  });
  const remove = useMutation({
    mutationFn: async (id: string) => must(await sb().from("videos").delete().eq("id", id)),
    onSuccess: () => {
      toast.success("Video removed");
      void queryClient.invalidateQueries({ queryKey: ["admin-videos"] });
      void queryClient.invalidateQueries({ queryKey: ["videos"] });
    },
    onError: (error) => toast.error(errText(error)),
  });
  return (
    <div className="grid gap-4">
      <PageHeader
        title="Videos"
        description="Paste a YouTube link (best for longer videos) or upload a file. Tick “tutorial” to publish how-to videos in English or Twi on the Tutorials page."
        actions={
          <Button className="h-9 rounded-lg px-3.5 text-sm" onClick={() => setEditing("new")}>
            <Film className="size-4" aria-hidden /> Add video
          </Button>
        }
      />
      {videos.isLoading ? (
        <Spinner className="text-sea" />
      ) : !videos.data?.length ? (
        <EmptyState icon={<Film className="size-6" />} title="No videos yet" action={<Button onClick={() => setEditing("new")}>Add your first video</Button>}>
          Upload your videos to YouTube, then paste the link here.
        </EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {videos.data.map((video) => (
            <li key={video.id} className="overflow-hidden rounded-2xl border border-line bg-card">
              <div className="relative aspect-video bg-navy">
                {videoThumb(video) ? <img src={videoThumb(video)} alt="" className="size-full object-cover" /> : null}
                <span className="absolute top-2 left-2 flex gap-1">
                  <StatusPill tone={video.published ? "sea" : "neutral"}>{video.published ? "Published" : "Hidden"}</StatusPill>
                  {video.is_tutorial ? <StatusPill tone="navy">Tutorial · {LANGUAGE_LABEL[video.language]}</StatusPill> : null}
                  {video.featured ? <StatusPill tone="navy">Featured</StatusPill> : null}
                </span>
              </div>
              <div className="flex items-start gap-2 p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold tracking-widest text-sea uppercase">{video.source === "youtube" ? "YouTube" : video.source === "tiktok" ? "TikTok" : "Upload"} · {video.is_tutorial ? video.topic : video.category}</p>
                  <p className="mt-1 line-clamp-2 font-semibold text-ink">{video.title}</p>
                </div>
                <button type="button" onClick={() => setEditing(video)} className="grid size-10 place-items-center rounded-lg text-navy hover:bg-sky" aria-label={`Edit ${video.title}`}>
                  <Pencil className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Remove “${video.title}”?`)) remove.mutate(video.id);
                  }}
                  className="grid size-10 place-items-center rounded-lg text-danger hover:bg-danger-bg"
                  aria-label={`Delete ${video.title}`}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Add a video" : "Edit video"} wide>
        {editing !== null ? <VideoForm video={editing === "new" ? null : editing} onDone={() => setEditing(null)} /> : null}
      </Modal>
    </div>
  );
}

