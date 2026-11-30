import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export type Slide = { name: string; width: number; height: number; alt: string };

/** Online Trading Platform banners. The Christmas campaign leads while it runs. */
export const SHOP_SLIDES: Slide[] = [
  {
    name: "banner-xmas",
    width: 1280,
    height: 640,
    alt: "JonnyBee Son and Daughter Online Trading Platform Xmas Bonas — Shop More, Get More! Special Xmas bonuses on your trades, better deals and discounts. At Assin Foso and beyond.",
  },
  {
    name: "banner-shop",
    width: 1280,
    height: 853,
    alt: "JonnyBee Son and Daughter Online Trading Platform — Your Trusted Online Shopping Partner! Online shopping, e-commerce solutions, airtime and data, utility bills, TV subscription and mobile money in Assin Foso.",
  },
];

/**
 * A 3:2 slideshow. Banners with another shape are shown whole over a soft blurred copy of
 * themselves, so no text on the artwork is ever cropped. Auto-advances every 6 s, pauses on
 * hover, focus or when the visitor prefers reduced motion, and supports swipe on phones.
 */
export function BannerSlideshow({
  slides,
  className,
  priority = false,
  sizes = "100vw",
  interval = 6000,
  label = "Banners",
}: {
  slides: Slide[];
  className?: string;
  priority?: boolean;
  sizes?: string;
  interval?: number;
  label?: string;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = slides.length;
  const go = (n: number) => setIndex(((n % count) + count) % count);

  useEffect(() => {
    if (count < 2 || paused) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => setIndex((i) => (i + 1) % count), interval);
    return () => window.clearTimeout(id);
  }, [index, paused, count, interval]);

  return (
    <div
      className={cn("group relative aspect-[3/2] overflow-hidden bg-navy", className)}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => (touchX.current = e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        const start = touchX.current;
        const end = e.changedTouches[0]?.clientX;
        touchX.current = null;
        if (start == null || end == null || Math.abs(end - start) < 40) return;
        go(end < start ? index + 1 : index - 1);
      }}
    >
      {slides.map((slide, i) => {
        const wide = slide.width / slide.height > 1.55;
        const active = i === index;
        return (
          <div
            key={slide.name}
            className={cn("absolute inset-0 transition-opacity duration-700", active ? "opacity-100" : "pointer-events-none opacity-0")}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}`}
            aria-hidden={!active}
          >
            {wide ? (
              <img
                src={`/brand/${slide.name}-720.webp`}
                alt=""
                aria-hidden
                className="absolute inset-0 size-full scale-110 object-cover opacity-70 blur-xl"
                loading={i === 0 && priority ? "eager" : "lazy"}
                decoding="async"
              />
            ) : null}
            <img
              src={`/brand/${slide.name}.webp`}
              srcSet={`/brand/${slide.name}-720.webp 720w, /brand/${slide.name}.webp 1280w`}
              sizes={sizes}
              alt={slide.alt}
              width={slide.width}
              height={slide.height}
              className={cn("relative size-full", wide ? "object-contain" : "object-cover")}
              loading={i === 0 && priority ? "eager" : "lazy"}
              fetchPriority={i === 0 && priority ? "high" : "auto"}
              decoding="async"
            />
          </div>
        );
      })}
      {count > 1 ? (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              go(index - 1);
            }}
            className="absolute top-1/2 left-2 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-navy shadow-md transition hover:bg-white sm:grid sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            aria-label="Previous banner"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              go(index + 1);
            }}
            className="absolute top-1/2 right-2 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-navy shadow-md transition hover:bg-white sm:grid sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            aria-label="Next banner"
          >
            <ChevronRight className="size-5" />
          </button>
          <div className="absolute inset-x-0 bottom-1 flex justify-center">
            {slides.map((slide, i) => (
              <button
                key={slide.name}
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  go(i);
                }}
                className="grid size-7 place-items-center"
                aria-label={`Show banner ${i + 1}`}
                aria-current={i === index}
              >
                <span className={cn("block h-2 rounded-full shadow ring-1 ring-navy/20 transition-all", i === index ? "w-6 bg-white" : "w-2 bg-white/60")} />
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
