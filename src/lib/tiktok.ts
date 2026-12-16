import { createServerFn } from "@tanstack/react-start";
import { isTikTokHost, isTikTokShortLink, tiktokIdFromFullLink } from "@/lib/video-ref";

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

/**
 * Follow a TikTok link to its numeric video id. Only TikTok hosts are ever requested, and every
 * hop and the final address must be TikTok. Exported separately so it can be tested.
 */
export async function followTikTokLink(input: string, fetchImpl: Fetch = fetch): Promise<{ id: string | null; error?: string }> {
  const direct = tiktokIdFromFullLink(input);
  if (direct) return { id: direct };
  if (!isTikTokShortLink(input)) return { id: null, error: "That isn't a TikTok video link." };

  let current = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
  current.protocol = "https:";
  for (let hop = 0; hop < 5; hop++) {
    if (!isTikTokHost(current.hostname)) return { id: null, error: "That link doesn't lead to TikTok." };
    let res: Response;
    try {
      res = await fetchImpl(current.toString(), {
        method: "GET",
        redirect: "manual",
        headers: { "user-agent": "Mozilla/5.0 (Linux; Android 13) JonnyBeeLinkCheck/1.0", accept: "text/html" },
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      return { id: null, error: "TikTok didn't answer. Try again, or paste the full link from the TikTok app." };
    }
    const location = res.headers.get("location");
    await res.body?.cancel().catch(() => undefined);
    if (res.status >= 300 && res.status < 400 && location) {
      const next = new URL(location, current);
      if (next.protocol !== "https:" || !isTikTokHost(next.hostname)) return { id: null, error: "That link doesn't lead to TikTok." };
      const id = tiktokIdFromFullLink(next.toString());
      if (id) return { id };
      current = next;
      continue;
    }
    break;
  }
  return {
    id: null,
    error: "We couldn't find a TikTok video at that link. It may be private or deleted. Open the video in TikTok, tap Share → Copy link, and paste it here.",
  };
}

/** Server function: browsers can't read cross-site redirects, so short links are resolved here. */
export const resolveTikTokLink = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const url = typeof input === "object" && input && "url" in input ? String((input as { url: unknown }).url).trim() : "";
    if (!url || url.length > 300) throw new Error("Paste a TikTok link.");
    return { url };
  })
  .handler(async ({ data }) => followTikTokLink(data.url));
