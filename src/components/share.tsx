import { useEffect, useState } from "react";
import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { WHATSAPP_GREEN, WhatsAppIcon } from "@/components/contact";
import { cn } from "@/lib/cn";

function pageUrl(path: string) {
  const origin = typeof window === "undefined" ? "https://jonnybee.org" : window.location.origin;
  return `${origin}${path}`;
}

/**
 * Word of mouth is how most people in Assin Foso find a shop, so every product
 * and shop can be passed on in one tap: WhatsApp first, then the phone's own
 * share sheet (Facebook, SMS, Telegram…) where the browser offers one.
 */
export function ShareRow({ title, text, path, className, onDark = false, label = "Share on WhatsApp" }: { title: string; text: string; path: string; className?: string; onDark?: boolean; label?: string }) {
  const [native, setNative] = useState(false);
  useEffect(() => setNative(typeof navigator !== "undefined" && typeof navigator.share === "function"), []);

  const shareNative = async () => {
    const url = pageUrl(path);
    try {
      await navigator.share({ title, text, url });
    } catch (error) {
      if ((error as Error)?.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied");
      } catch {
        toast.error("Could not share. Copy the address from your browser instead.");
      }
    }
  };

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(`${text} ${pageUrl(path)}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold",
          onDark ? "bg-white/10 text-white ring-1 ring-white/30 hover:bg-white/20" : "border border-line bg-card text-navy hover:bg-sky",
        )}
        onClick={(e) => {
          // Use the real address at click time (the server render has no window).
          e.currentTarget.href = `https://wa.me/?text=${encodeURIComponent(`${text} ${pageUrl(path)}`)}`;
        }}
      >
        <span style={{ color: onDark ? undefined : WHATSAPP_GREEN }}><WhatsAppIcon className="size-4" /></span> {label}
      </a>
      {native ? (
        <button type="button" aria-label="More ways to share" onClick={() => void shareNative()} className={cn(
            "inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold",
            onDark ? "bg-white/10 text-white ring-1 ring-white/30 hover:bg-white/20" : "border border-line bg-card text-navy hover:bg-sky",
          )}
        >
          <Share2 className="size-4" aria-hidden /> More
        </button>
      ) : null}
    </div>
  );
}
