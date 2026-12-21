import { SHOP, SITE, SUPABASE_KEY, SUPABASE_URL } from "@/lib/config";

/** The one public address search engines should index. */
export const ORIGIN = `https://${SITE.domain}`;
export const PHONE_INTL = `+233${SITE.phone.replace(/\D/g, "").replace(/^0/, "")}`;

const ADDRESS = {
  "@type": "PostalAddress",
  addressLocality: SITE.town,
  addressRegion: SITE.region,
  addressCountry: "GH",
} as const;

type Meta = Record<string, unknown>;

/**
 * Title, description, canonical link and optional structured data for one page.
 * Share-card tags (og:*) are added site-wide by the platform, so they are not set here.
 */
export function seo({ title, description, path, noindex, jsonLd }: { title: string; description?: string; path?: string; noindex?: boolean; jsonLd?: object | object[] }) {
  const meta: Meta[] = [{ title }];
  if (description) meta.push({ name: "description", content: clip(description, 160) });
  if (noindex) meta.push({ name: "robots", content: "noindex, nofollow" });
  for (const block of jsonLd ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : []) meta.push({ "script:ld+json": block });
  return { meta, links: path && !noindex ? [{ rel: "canonical", href: `${ORIGIN}${path}` }] : [] };
}

/** Shortens text for a description, ending it as a sentence so the next one reads on. */
export function sentence(text: string, max: number) {
  const out = clip(text, max);
  return /[.!?…]$/.test(out) ? out : `${out}.`;
}

export function clip(text: string, max: number) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

/** Who runs the site: shown by Google next to search results and in the knowledge panel. */
export const ORGANIZATION_LD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${ORIGIN}/#org`,
  name: "JonnyBee Son and Daughter",
  alternateName: ["JonnyBee", SITE.name, SHOP.name],
  url: ORIGIN,
  logo: `${ORIGIN}/apps/care-512.png`,
  email: SITE.inbox,
  telephone: PHONE_INTL,
  address: ADDRESS,
  areaServed: ["Assin Foso", "Assin Municipality", "Central Region, Ghana"],
  contactPoint: [{ "@type": "ContactPoint", telephone: PHONE_INTL, contactType: "customer service", availableLanguage: ["English", "Twi"] }],
};

export const WEBSITE_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${ORIGIN}/#website`,
  name: "JonnyBee",
  url: ORIGIN,
  publisher: { "@id": `${ORIGIN}/#org` },
  potentialAction: {
    "@type": "SearchAction",
    target: { "@type": "EntryPoint", urlTemplate: `${ORIGIN}/shop?q={search_term_string}` },
    "query-input": "required name=search_term_string",
  },
};

/** The home-care business, so it can appear for "home care Assin Foso" and on Google Maps-style results. */
export const HOME_CARE_LD = {
  "@context": "https://schema.org",
  "@type": "HomeAndConstructionBusiness",
  "@id": `${ORIGIN}/care#business`,
  additionalType: "https://schema.org/MedicalBusiness",
  name: SITE.name,
  slogan: SITE.tagline,
  description: `${SITE.promise} Personal care, elderly care, child care, housekeeping, meal preparation, companionship and health monitoring support at home in ${SITE.town}.`,
  url: `${ORIGIN}/care`,
  image: `${ORIGIN}/og.jpg`,
  logo: `${ORIGIN}/apps/care-512.png`,
  telephone: PHONE_INTL,
  email: SITE.inbox,
  address: ADDRESS,
  areaServed: ["Assin Foso", "Assin Municipality", "Central Region"],
  parentOrganization: { "@id": `${ORIGIN}/#org` },
};

export const ONLINE_STORE_LD = {
  "@context": "https://schema.org",
  "@type": "OnlineStore",
  "@id": `${ORIGIN}/shop#store`,
  name: SHOP.name,
  slogan: SHOP.slogan,
  description: SHOP.about,
  url: `${ORIGIN}/shop`,
  logo: `${ORIGIN}/apps/shop-512.png`,
  telephone: PHONE_INTL,
  email: SITE.inbox,
  address: ADDRESS,
  areaServed: ["Assin Foso", "Assin Municipality", "Ghana"],
  currenciesAccepted: "GHS",
  paymentAccepted: "Mobile Money, Cash on delivery",
  parentOrganization: { "@id": `${ORIGIN}/#org` },
};

export function breadcrumbs(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, item: `${ORIGIN}${item.path}` })),
  };
}

/** Reads public rows straight from the database API (works on the server and in the browser). */
export async function publicRows<T>(table: string, query: string): Promise<T[]> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    return (await res.json()) as T[];
  } catch {
    return [];
  }
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
