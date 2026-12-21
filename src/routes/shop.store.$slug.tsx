import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  Clapperboard,
  Facebook,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Youtube,
} from "lucide-react";
import { SiteShell } from "@/components/site-shell";
import { ProductCard, ProductGridSkeleton } from "@/components/shop/product-card";
import { NoVideosYet, StoreVideoGrid, useStoreVideos } from "@/components/shop/store-videos";
import { EmptyState, Spinner } from "@/components/ui";
import { cn } from "@/lib/cn";
import { cdnImage } from "@/lib/cloudinary";
import { refFromUrl } from "@/lib/video-ref";
import { VideoFrame } from "@/components/video-frame";
import { shortDate, waLink } from "@/lib/format";
import { ShareRow } from "@/components/share";
import { ORIGIN, breadcrumbs, publicRows, sentence, seo } from "@/lib/seo";
import { trackView, useProducts } from "@/lib/queries";
import { useSession } from "@/lib/session";
import { must, sb } from "@/lib/supabase";
import type { Store } from "@/lib/types";

export const Route = createFileRoute("/shop/store/$slug")({
  validateSearch: (search: Record<string, unknown>): { tab?: "videos" } =>
    search.tab === "videos" ? { tab: "videos" } : {},
  component: StorePage,
  loader: async ({ params }) => {
    const [row] = await publicRows<StoreSeo>(
      "stores",
      `slug=eq.${encodeURIComponent(params.slug)}&select=name,slug,description,town,region,logo_url,banner_url,phone,whatsapp&limit=1`,
    );
    return { seo: row ?? null };
  },
  staleTime: 5 * 60_000,
  head: ({ loaderData }) => {
    const s = loaderData?.seo;
    if (!s) return seo({ title: "Shop — JonnyBee Online Trading Platform", noindex: true });
    const path = `/shop/store/${s.slug}`;
    const where = s.town || "Assin Foso";
    const tel = s.whatsapp || s.phone;
    return seo({
      title: `${s.name} — Shop Online in ${where} | JonnyBee`,
      description: `${s.description ? `${sentence(s.description, 100)} ` : ""}Shop ${s.name} in ${where} on JonnyBee: see products and videos, order on WhatsApp, free delivery, MoMo or cash.`,
      path,
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "Store",
          name: s.name,
          description: s.description || undefined,
          url: `${ORIGIN}${path}`,
          image: s.banner_url || s.logo_url || undefined,
          logo: s.logo_url || undefined,
          telephone: tel ? `+233${tel.replace(/\D/g, "").replace(/^0/, "").replace(/^233/, "")}` : undefined,
          address: { "@type": "PostalAddress", addressLocality: where, addressRegion: s.region || "Central Region", addressCountry: "GH" },
          paymentAccepted: "Mobile Money, Cash on delivery",
          currenciesAccepted: "GHS",
        },
        breadcrumbs([
          { name: "Shop", path: "/shop" },
          { name: "Shops", path: "/shop/stores" },
          { name: s.name, path },
        ]),
      ],
    });
  },
});

type StoreSeo = {
  name: string;
  slug: string;
  description: string | null;
  town: string | null;
  region: string | null;
  logo_url: string | null;
  banner_url: string | null;
  phone: string | null;
  whatsapp: string | null;
};

function StorePage() {
  const { slug } = Route.useParams();
  const store = useQuery({
    queryKey: ["store", slug],
    queryFn: async () =>
      must(await sb().from("stores").select("*").eq("slug", slug).maybeSingle()) as Store | null,
  });
  const products = useProducts({ storeId: store.data?.id, limit: 60 }, undefined);
  const videos = useStoreVideos({ storeId: store.data?.id });
  const { tab } = Route.useSearch();
  const { userId } = useSession();
  useEffect(() => {
    if (store.data?.id) trackView("store", store.data.id);
  }, [store.data?.id]);

  if (store.isLoading) {
    return (
      <SiteShell>
        <div className="grid min-h-[50vh] place-items-center text-sea">
          <Spinner className="size-8" />
        </div>
      </SiteShell>
    );
  }
  if (!store.data) {
    return (
      <SiteShell>
        <div className="mx-auto max-w-3xl px-5 py-16">
          <EmptyState
            title="Shop not found"
            action={
              <Link
                to="/shop"
                className="inline-flex h-12 items-center rounded-xl bg-sea px-5 font-semibold text-on-sea"
              >
                Back to the shop
              </Link>
            }
          >
            This shop may be closed.
          </EmptyState>
        </div>
      </SiteShell>
    );
  }
  const s = store.data;
  const contact = s.whatsapp || s.phone;
  const shopVideo = refFromUrl(s.video_url);
  return (
    <SiteShell>
      <section className="relative bg-navy text-on-navy">
        {s.banner_url ? (
          <img
            src={cdnImage(s.banner_url, 1600)}
            alt=""
            className="absolute inset-0 size-full object-cover opacity-30"
          />
        ) : null}
        <div className="relative mx-auto flex max-w-7xl flex-wrap items-center gap-5 px-5 py-10">
          <span className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-mint text-3xl font-bold text-sea">
            {s.logo_url ? (
              <img src={cdnImage(s.logo_url, 160)} alt="" className="size-full object-cover" />
            ) : (
              s.name[0]
            )}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-2 font-display text-3xl font-bold sm:text-4xl">
              {s.name}
              {s.verified ? (
                <BadgeCheck className="size-7 text-mint" aria-label="Verified seller" />
              ) : null}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-navy-muted">
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-4" aria-hidden /> {s.town}, {s.region}
              </span>
              <span>Selling since {shortDate(s.created_at)}</span>
            </p>
            {s.description ? (
              <p className="mt-3 max-w-2xl text-base text-navy-muted">{s.description}</p>
            ) : null}
            <ShareRow onDark label="Share this shop" className="mt-4" title={s.name} text={`Visit ${s.name} on JonnyBee, ${s.town}:`} path={`/shop/store/${s.slug}`} />
          </div>
          {contact || s.facebook_url || s.youtube_url ? (
            <div className="flex flex-wrap gap-2">
              {contact ? (
                <a
                  href={waLink(
                    contact,
                    `Hello ${s.name}, I found your shop on the JonnyBee Online Trading Platform.`,
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#137a3e] px-4 font-semibold text-white"
                >
                  <MessageCircle className="size-4" aria-hidden /> WhatsApp
                </a>
              ) : null}
              {s.facebook_url ? (
                <a
                  href={s.facebook_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#1565d8] px-4 font-semibold text-white"
                >
                  <Facebook className="size-4" aria-hidden /> Facebook
                </a>
              ) : null}
              {s.youtube_url ? (
                <a
                  href={s.youtube_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#d90000] px-4 font-semibold text-white"
                >
                  <Youtube className="size-4" aria-hidden /> YouTube
                </a>
              ) : null}
              {s.phone ? (
                <a
                  href={`tel:${s.phone}`}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-white/10 px-4 font-semibold"
                >
                  <Phone className="size-4" aria-hidden /> Call
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>
      <div className="mx-auto max-w-7xl px-5 py-8">
        {shopVideo ? (
          <div className="mb-8 max-w-2xl overflow-hidden rounded-2xl bg-black ring-1 ring-line">
            <VideoFrame video={shopVideo} title={`${s.name} video`} rounded={false} />
          </div>
        ) : null}
        <div className="flex gap-1 border-b border-line" role="tablist" aria-label="Shop content">
          {[
            { id: undefined, label: "Products", count: products.data?.count ?? 0, icon: Package },
            {
              id: "videos" as const,
              label: "Videos",
              count: videos.data?.length ?? 0,
              icon: Clapperboard,
            },
          ].map((t) => {
            const active = tab === t.id;
            const Icon = t.icon;
            return (
              <Link
                key={t.label}
                to="/shop/store/$slug"
                params={{ slug }}
                search={t.id ? { tab: t.id } : {}}
                replace
                resetScroll={false}
                role="tab"
                aria-selected={active}
                className={cn(
                  "-mb-px inline-flex h-12 min-w-0 flex-1 items-center justify-center gap-1.5 border-b-[3px] px-1.5 text-base font-semibold sm:flex-none sm:gap-2 sm:px-4 sm:text-lg",
                  active ? "border-sea text-ink" : "border-transparent text-muted hover:text-ink",
                )}
              >
                <Icon className={cn("size-5", active ? "text-sea" : "text-faint")} aria-hidden />
                {t.label}
                <span
                  className={cn(
                    "rounded-full px-2 text-sm font-bold",
                    active ? "bg-mint text-sea-2" : "bg-paper text-faint",
                  )}
                >
                  {t.count}
                </span>
              </Link>
            );
          })}
        </div>
        <div className="mt-5" role="tabpanel">
          {tab === "videos" ? (
            videos.isLoading ? (
              <div className="grid min-h-40 place-items-center text-sea">
                <Spinner className="size-7" />
              </div>
            ) : videos.data?.length ? (
              <StoreVideoGrid videos={videos.data} />
            ) : (
              <NoVideosYet owner={Boolean(s.owner_id && s.owner_id === userId)} />
            )
          ) : products.isLoading ? (
            <ProductGridSkeleton />
          ) : products.data?.products.length ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
              {products.data.products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : store.data.owner_id && store.data.owner_id === userId ? (
            <EmptyState
              title="Your shop is live — add your first product"
              action={
                <Link
                  to="/sell"
                  search={{ tab: "products", add: true }}
                  className="inline-flex h-11 items-center rounded-xl bg-sea px-4 font-bold text-white"
                >
                  Add a product
                </Link>
              }
            >
              Customers can already find your shop in the Shops directory. Products you add appear
              here and across the Online Trading Platform straight away.
            </EmptyState>
          ) : (
            <EmptyState title="Products coming soon">
              This shop is getting ready. You can already contact the seller using the buttons
              above.
            </EmptyState>
          )}
        </div>
      </div>
    </SiteShell>
  );
}
