import { createFileRoute } from "@tanstack/react-router";
import { ORIGIN, publicRows } from "@/lib/seo";

/** Public pages Google should list, plus every live shop and product. */
const STATIC_PAGES: { path: string; priority: string; changefreq: string }[] = [
  { path: "/", priority: "1.0", changefreq: "weekly" },
  { path: "/care", priority: "0.9", changefreq: "monthly" },
  { path: "/shop", priority: "0.9", changefreq: "daily" },
  { path: "/shop/stores", priority: "0.8", changefreq: "daily" },
  { path: "/sell", priority: "0.7", changefreq: "monthly" },
  { path: "/shop/about", priority: "0.6", changefreq: "monthly" },
  { path: "/careers", priority: "0.6", changefreq: "weekly" },
  { path: "/videos", priority: "0.5", changefreq: "weekly" },
  { path: "/tutorials", priority: "0.5", changefreq: "monthly" },
];

const xmlEscape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const day = (value?: string | null) => (value ? value.slice(0, 10) : undefined);

function entry(path: string, opts: { lastmod?: string; changefreq?: string; priority?: string }) {
  return [
    "  <url>",
    `    <loc>${xmlEscape(`${ORIGIN}${path}`)}</loc>`,
    opts.lastmod ? `    <lastmod>${opts.lastmod}</lastmod>` : "",
    opts.changefreq ? `    <changefreq>${opts.changefreq}</changefreq>` : "",
    opts.priority ? `    <priority>${opts.priority}</priority>` : "",
    "  </url>",
  ]
    .filter(Boolean)
    .join("\n");
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const [stores, products] = await Promise.all([
          publicRows<{ slug: string; created_at: string }>("stores", "select=slug,created_at&status=eq.active&order=created_at.desc&limit=2000"),
          publicRows<{ id: string; updated_at: string | null; created_at: string }>(
            "products",
            "select=id,updated_at,created_at&status=eq.active&order=updated_at.desc&limit=10000",
          ),
        ]);
        const urls = [
          ...STATIC_PAGES.map((p) => entry(p.path, p)),
          ...stores.map((s) => entry(`/shop/store/${encodeURIComponent(s.slug)}`, { lastmod: day(s.created_at), changefreq: "weekly", priority: "0.7" })),
          ...products.map((p) => entry(`/shop/product/${p.id}`, { lastmod: day(p.updated_at ?? p.created_at), changefreq: "weekly", priority: "0.6" })),
        ];
        const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
        return new Response(body, {
          headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});
