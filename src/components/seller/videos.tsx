import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Clapperboard, ExternalLink, Eye, EyeOff, Link2, Plus, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Badge, Btn, Card, Empty, Field, PageHeader, inputCls, relTime } from "@/components/manage/kit";
import { ShortVideoInput } from "@/components/media-upload";
import { STORE_VIDEO_SELECT, StoreVideoPlayer, StoreVideoThumb } from "@/components/shop/store-videos";
import { Modal } from "@/components/ui";
import { youtubeId } from "@/lib/cloudinary";
import { errText, must, sb } from "@/lib/supabase";
import type { Store, StoreVideo } from "@/lib/types";
import { cn } from "@/lib/cn";

type Source = "upload" | "youtube";

/** Seller centre → Videos: post product videos that show on the shop page and product pages. */
export function SellerVideos({ store }: { store: Store }) {
  const queryClient = useQueryClient();
  const videos = useQuery({
    queryKey: ["seller", "store-videos", store.id],
    queryFn: async () => must(await sb().from("store_videos").select(STORE_VIDEO_SELECT).eq("store_id", store.id).order("created_at", { ascending: false })) as StoreVideo[],
  });
  const products = useQuery({
    queryKey: ["seller", "product-names", store.id],
    queryFn: async () => must(await sb().from("products").select("id,title").eq("store_id", store.id).order("title")) as { id: string; title: string }[],
  });

  const [source, setSource] = useState<Source>("upload");
  const [title, setTitle] = useState("");
  const [productId, setProductId] = useState("");
  const [uploaded, setUploaded] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [description, setDescription] = useState("");
  const [playing, setPlaying] = useState<StoreVideo | null>(null);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["seller", "store-videos"] });
    void queryClient.invalidateQueries({ queryKey: ["store-videos"] });
  };

  const create = useMutation({
    mutationFn: async () => {
      const name = title.trim();
      if (name.length < 2) throw new Error("Give the video a short title, e.g. “Ladies sandals — all colours”.");
      let yt: string | null = null;
      let url: string | null = null;
      if (source === "youtube") {
        yt = youtubeId(link);
        if (!yt) throw new Error("Paste a YouTube link, e.g. https://youtu.be/… or https://www.youtube.com/shorts/…");
      } else {
        if (!uploaded) throw new Error("Upload a video from your phone first.");
        url = uploaded;
      }
      must(
        await sb()
          .from("store_videos")
          .insert({ store_id: store.id, product_id: productId || null, title: name.slice(0, 120), description: description.trim().slice(0, 600), youtube_id: yt, video_url: url }),
      );
    },
    onSuccess: () => {
      toast.success("Video posted — customers can watch it on your shop page");
      setTitle("");
      setProductId("");
      setUploaded(null);
      setLink("");
      setDescription("");
      refresh();
    },
    onError: (e) => toast.error(errText(e)),
  });
  const toggle = useMutation({
    mutationFn: async (v: StoreVideo) => must(await sb().from("store_videos").update({ published: !v.published }).eq("id", v.id)),
    onSuccess: refresh,
    onError: (e) => toast.error(errText(e)),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => must(await sb().from("store_videos").delete().eq("id", id)),
    onSuccess: () => {
      toast.success("Video removed");
      refresh();
    },
    onError: (e) => toast.error(errText(e)),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    create.mutate();
  }

  const list = videos.data ?? [];

  return (
    <>
      <PageHeader
        title="Videos"
        description="Show your products in action. Videos appear on your shop page under “Videos”, and on the product's page when you link one."
        actions={
          <Link
            to="/shop/store/$slug"
            params={{ slug: store.slug }}
            search={{ tab: "videos" }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-sm font-bold text-navy hover:bg-paper"
          >
            <ExternalLink className="size-4" aria-hidden /> See them on my shop
          </Link>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[1fr_1.3fr]">
        <Card title="Post a video">
          <form onSubmit={submit} className="grid gap-3">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-paper p-1" role="radiogroup" aria-label="Video source">
              {(
                [
                  { id: "upload", label: "From my phone", icon: UploadCloud },
                  { id: "youtube", label: "YouTube link", icon: Link2 },
                ] as const
              ).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={source === o.id}
                  onClick={() => setSource(o.id)}
                  className={cn("inline-flex h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-bold", source === o.id ? "bg-white text-sea-2 shadow-sm" : "text-muted")}
                >
                  <o.icon className="size-4" aria-hidden /> {o.label}
                </button>
              ))}
            </div>
            {source === "upload" ? (
              <ShortVideoInput value={uploaded} onChange={setUploaded} folder="videos" label="Choose a video from your gallery" />
            ) : (
              <Field label="YouTube link" hint="A video or Short from your YouTube channel">
                <input className={inputCls} value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://youtu.be/…" inputMode="url" />
              </Field>
            )}
            <Field label="Title">
              <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="e.g. New ladies sandals — all colours" />
            </Field>
            <Field label="Which product is this about?" hint="Optional — the video also shows on that product's page">
              <select className={inputCls} value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">Whole shop / several products</option>
                {(products.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Description" hint="Optional — sizes, colours, price, how to order">
              <textarea
                className={`${inputCls} h-auto min-h-20 py-2`}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={600}
                rows={3}
              />
            </Field>
            <Btn type="submit" tone="primary" disabled={create.isPending || (source === "upload" && !uploaded)}>
              <Plus className="size-4" aria-hidden /> {create.isPending ? "Posting…" : "Post video"}
            </Btn>
          </form>
        </Card>
        <Card title={`Your videos (${list.length})`} flush>
          {list.length === 0 ? (
            <Empty icon={<Clapperboard className="size-5" />} title="No videos yet">
              Short clips of your products help customers trust what they're buying. Record one on your phone and post it here.
            </Empty>
          ) : (
            <ul className="divide-y divide-line">
              {list.map((v) => (
                <li key={v.id} className="flex flex-wrap items-center gap-3 p-3">
                  <button type="button" onClick={() => setPlaying(v)} className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-navy" aria-label={`Play ${v.title}`}>
                    <StoreVideoThumb video={v} />
                  </button>
                  <span className="min-w-[10rem] flex-1">
                    <span className="block font-bold text-ink">{v.title}</span>
                    <span className="block text-sm text-faint">
                      {v.product ? `${v.product.title} · ` : ""}
                      {v.youtube_id ? "YouTube" : "Upload"} · {relTime(v.created_at)}
                    </span>
                  </span>
                  <Badge tone={v.published ? "green" : "gray"}>{v.published ? "Showing" : "Hidden"}</Badge>
                  <span className="flex gap-1.5">
                    <Btn size="sm" onClick={() => toggle.mutate(v)}>
                      {v.published ? <EyeOff className="size-3.5" aria-hidden /> : <Eye className="size-3.5" aria-hidden />} {v.published ? "Hide" : "Show"}
                    </Btn>
                    <Btn size="sm" tone="danger" onClick={() => window.confirm(`Delete “${v.title}”?`) && remove.mutate(v.id)}>
                      <Trash2 className="size-3.5" aria-hidden /> Delete
                    </Btn>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <Modal open={Boolean(playing)} onClose={() => setPlaying(null)} title={playing?.title ?? "Video"} wide>
        {playing ? <StoreVideoPlayer video={playing} /> : null}
      </Modal>
    </>
  );
}
