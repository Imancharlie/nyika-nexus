import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Pause, Play } from "lucide-react";
import { Photo } from "./kit";
import { countdown, dateRange, useL } from "@/lib/l";
import { cn } from "@/lib/utils";
import type { Campaign } from "@/types";

export const Countdown = ({ from, className }: { from: string; className?: string }) => {
  const { lang } = useL();
  const c = countdown(from, lang);
  return (
    <span className={cn("flex min-h-[58px] min-w-[72px] flex-col items-center justify-center rounded-2xl bg-card px-3 py-1.5 text-ink", className)}>
      <span className="text-2xl font-bold leading-none tracking-tight">{c.num}</span>
      <span className="text-[11.5px] font-semibold text-muted-foreground">{c.unit}</span>
    </span>
  );
};

const PHOTOS = ["/photos/pilot.webp", "/photos/farmers.webp", "/photos/field.webp", "/photos/team.webp"];
export const campaignPhoto = (c: Campaign, i = 0) => c.image || PHOTOS[i % PHOTOS.length];

export const CampaignSlide = ({ c, i = 0, to, tall, hidden, children }: { c: Campaign; i?: number; to: string; tall?: boolean; hidden?: boolean; children?: ReactNode }) => {
  const { L, lang } = useL();
  return (
    <Link to={to} tabIndex={hidden ? -1 : undefined} aria-hidden={hidden} className={cn("relative block w-full shrink-0 overflow-hidden rounded-[20px] text-white", tall ? "h-[250px] md:h-[340px]" : "h-[196px] md:h-[260px]")}>
      <Photo src={campaignPhoto(c, i)} className="absolute inset-0 h-full w-full object-[50%_25%]" />
      <span className="absolute inset-0 bg-gradient-to-b from-black/5 via-black/20 to-black/80" />
      <Countdown from={c.startsOn} className="absolute right-3 top-3" />
      <span className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
        <span className="flex min-w-0 flex-col">
          <span className={cn("font-semibold leading-tight tracking-tight", tall ? "text-[28px]" : "text-[22px]")}>{c.name}</span>
          <span className="text-[15px] font-medium">{dateRange(c.startsOn, c.endsOn, lang)}</span>
          {c.line && <span className="truncate text-[12.5px] text-white/85">{L(c.line, c.lineEn)}</span>}
        </span>
        {children ?? <ChevronRight className="h-5 w-5 shrink-0" />}
      </span>
    </Link>
  );
};

/** Fills the place of the campaigns while none is planned. */
export const HeroSlide = ({ to, src, srcSet, pos = "50% 50%", title, line, action, hidden }: { to: string; src?: string | null; srcSet?: string; pos?: string; title: string; line: string; action: string; hidden?: boolean }) => {
  const [bad, setBad] = useState(false);
  return (
    <Link to={to} tabIndex={hidden ? -1 : undefined} aria-hidden={hidden} className="relative block h-[230px] w-full overflow-hidden rounded-[20px] bg-brand-deep text-white md:h-[300px]">
      <img src={!src || bad ? "/photos/field.webp" : src} srcSet={bad ? undefined : srcSet} sizes="(min-width: 1024px) 960px, 100vw" alt="" onError={() => setBad(true)} style={{ objectPosition: pos }} className="absolute inset-0 h-full w-full object-cover" />
      <span className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-black/0" />
      <span className="absolute inset-x-4 bottom-4 flex flex-col items-start md:inset-x-6 md:bottom-6">
        <span className="max-w-[18ch] text-[24px] font-semibold leading-[1.12] tracking-tight md:text-[32px]">{title}</span>
        <span className="mt-1 line-clamp-2 max-w-[46ch] text-[13.5px] leading-snug text-white/85 md:text-[15px]">{line}</span>
        <span className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-4 text-[14px] font-bold text-ink">{action} <ChevronRight className="h-4 w-4" /></span>
      </span>
    </Link>
  );
};

/** A slideshow that stops when touched, hovered, focused or paused, and when the user prefers less motion. */
export const Slides = ({ children, label, every = 6000 }: { children: ((hidden: boolean) => ReactNode)[]; label: string; every?: number }) => {
  const { L } = useL();
  const still = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(!still);
  const [held, setHeld] = useState(false);
  const x = useRef(0);
  const n = children.length;

  useEffect(() => {
    if (!playing || held || n < 2) return;
    const timer = window.setTimeout(() => setAt((i) => (i + 1) % n), every);
    return () => window.clearTimeout(timer);
  }, [at, playing, held, n, every]);
  useEffect(() => setAt((i) => Math.min(i, Math.max(0, n - 1))), [n]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label={label}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      onTouchStart={(e) => { x.current = e.touches[0].clientX; setHeld(true); }}
      onTouchEnd={(e) => {
        const moved = e.changedTouches[0].clientX - x.current;
        setHeld(false);
        if (Math.abs(moved) > 45) setAt((i) => (i + (moved < 0 ? 1 : n - 1)) % n);
      }}
    >
      <div className="overflow-hidden rounded-[20px]">
        <div className="flex transition-transform duration-500 ease-out" style={{ transform: `translateX(-${at * 100}%)` }}>
          {children.map((slide, i) => <div key={i} className="w-full shrink-0">{slide(i !== at)}</div>)}
        </div>
      </div>
      {n > 1 && (
        <div className="flex items-center justify-center">
          {children.map((_, i) => (
            <button key={i} type="button" aria-label={`${i + 1} / ${n}`} aria-current={i === at} onClick={() => setAt(i)} className="grid h-11 w-7 place-items-center">
              <span className={cn("h-2 rounded-full transition-all", i === at ? "w-5 bg-brand" : "w-2 bg-[#AEB4B7]")} />
            </button>
          ))}
          <button type="button" onClick={() => setPlaying((v) => !v)} aria-label={playing ? L("Simamisha picha", "Pause slides") : L("Endesha picha", "Play slides")} className="grid h-11 w-11 place-items-center text-muted-foreground">
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
        </div>
      )}
    </section>
  );
};
