import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Check, ChevronRight, Loader2, Minus, Plus } from "lucide-react";
import { useL } from "@/lib/l";
import { cn } from "@/lib/utils";

/* Small building blocks used by every screen, so that they all look and behave the same. */

export const Page = ({ children, wide, className }: { children: ReactNode; wide?: boolean; className?: string }) => (
  <div className={cn("mx-auto flex w-full flex-col gap-3", wide ? "max-w-5xl" : "max-w-2xl", className)}>{children}</div>
);

export const Title = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="mt-2 flex items-center justify-between gap-3">
    <h1 className="text-[30px] font-bold leading-[1.1] tracking-[-.04em] md:text-[34px]">{children}</h1>
    {action}
  </div>
);

export const Back = ({ to, title, onClick, action }: { to?: string; title: ReactNode; onClick?: () => void; action?: ReactNode }) => {
  const navigate = useNavigate();
  const { L } = useL();
  const go = () => {
    if (onClick) return onClick();
    // Opened from a notification or a shared link: there is nothing to go back to.
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate(to ?? "/");
  };
  return (
    <div className="flex min-h-12 items-center gap-2">
      <button type="button" onClick={go} aria-label={L("Rudi", "Back")} className="press grid h-12 w-12 shrink-0 place-items-center rounded-full bg-card">
        <ArrowLeft className="h-[22px] w-[22px]" strokeWidth={1.7} />
      </button>
      <h1 className="min-w-0 flex-1 text-lg font-semibold leading-tight">{title}</h1>
      {action}
    </div>
  );
};

export const H2 = ({ children, to, link }: { children: ReactNode; to?: string; link?: string }) => (
  <div className="mt-2 flex min-h-11 items-center justify-between gap-3">
    <h2 className="text-[17px] font-semibold tracking-[-.01em]">{children}</h2>
    {to && <Link to={to} className="flex min-h-11 items-center text-sm font-bold text-brand">{link}</Link>}
  </div>
);

export const Card = ({ children, className, as: Tag = "section" }: { children: ReactNode; className?: string; as?: "section" | "div" | "article" }) => (
  <Tag className={cn("rounded-[18px] bg-card p-4", className)}>{children}</Tag>
);

/** The main button of a form stays above the bottom menu, so the thumb always reaches it. */
export const StickyBar = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn("sticky bottom-[calc(70px+env(safe-area-inset-bottom))] z-10 -mx-4 flex flex-col gap-2 bg-background/95 px-4 py-3 backdrop-blur lg:bottom-0 lg:mx-0 lg:px-0", className)}>{children}</div>
);

export const Round = ({ children, tone = "brand" }: { children: ReactNode; tone?: "brand" | "amber" | "alert" }) => (
  <span
    className={cn(
      "grid h-11 w-11 shrink-0 place-items-center rounded-full [&_svg]:h-[22px] [&_svg]:w-[22px]",
      tone === "brand" && "bg-inset text-brand",
      tone === "amber" && "bg-amber-tint text-amber",
      tone === "alert" && "bg-alert-tint text-alert",
    )}
  >
    {children}
  </span>
);

/** A tappable line: icon, title, small text, and something on the right. */
export const Row = ({ to, onClick, icon, title, sub, end, tone, className }: {
  to?: string; onClick?: () => void; icon?: ReactNode; title: ReactNode; sub?: ReactNode; end?: ReactNode;
  tone?: "brand" | "amber" | "alert"; className?: string;
}) => {
  const inner = (
    <>
      {icon && <Round tone={tone}>{icon}</Round>}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-base font-semibold leading-snug">{title}</span>
        {sub && <span className="text-[13px] leading-snug text-muted-foreground">{sub}</span>}
      </span>
      {end}
      {(to || onClick) && <ChevronRight className="h-[18px] w-[18px] shrink-0 text-muted-foreground" />}
    </>
  );
  const cls = cn("flex min-h-[68px] w-full items-center gap-3 rounded-[18px] bg-card p-4 text-left", (to || onClick) && "press", className);
  if (to) return <Link to={to} className={cls}>{inner}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
};

export const Badge = ({ children }: { children: ReactNode }) => (
  <span className="grid h-7 min-w-7 shrink-0 place-items-center rounded-full bg-alert px-2 text-[13px] font-bold text-white">{children}</span>
);

const buttonStyle = {
  main: "bg-brand text-white hover:bg-brand-deep",
  soft: "bg-brand-tint text-brand-deep",
  white: "bg-card text-ink hover:bg-inset",
  text: "bg-transparent text-brand",
  danger: "bg-transparent text-alert",
};
type ButtonLook = { look?: keyof typeof buttonStyle; small?: boolean };
const buttonClass = ({ look = "main", small }: ButtonLook, className?: string) =>
  cn(
    "press inline-flex items-center justify-center gap-2.5 rounded-2xl font-bold transition-colors disabled:opacity-50",
    small ? "min-h-11 px-4 text-sm" : "min-h-[54px] px-5 text-base",
    buttonStyle[look],
    className,
  );

export const Button = ({ look, small, busy, className, children, ...rest }: ButtonLook & { busy?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" {...rest} disabled={rest.disabled || busy} className={buttonClass({ look, small }, className)}>
    {busy && <Loader2 className="h-5 w-5 animate-spin" />}
    {children}
  </button>
);
export const ButtonLink = ({ to, look, small, className, children }: ButtonLook & { to: string; className?: string; children: ReactNode }) => (
  <Link to={to} className={buttonClass({ look, small }, className)}>{children}</Link>
);
export const ButtonAway = ({ href, look, small, className, children }: ButtonLook & { href: string; className?: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className={buttonClass({ look, small }, className)}>{children}</a>
);

export const Chips = <T extends string>({ options, value, onChange, label, wrap = true }: {
  options: { v: T; label: ReactNode }[]; value: T | T[]; onChange: (v: any) => void; // eslint-disable-line @typescript-eslint/no-explicit-any
   label: string; wrap?: boolean;
}) => {
  const on = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <div role="group" aria-label={label} className={cn("flex gap-2", wrap ? "flex-wrap" : "no-scrollbar -mx-4 overflow-x-auto px-4")}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          aria-pressed={on(o.v)}
          onClick={() => onChange(o.v)}
          className={cn("press min-h-11 shrink-0 rounded-full px-4 text-[15px] font-semibold transition-colors", on(o.v) ? "bg-ink text-white" : "bg-card text-ink [.bg-card_&]:bg-inset")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
};

/** One choice out of several, each with a title, a line of text and perhaps a price. */
export const Choice = ({ on, onClick, title, sub, end, icon, multi, children }: {
  on: boolean; onClick: () => void; title: ReactNode; sub?: ReactNode; end?: ReactNode; icon?: ReactNode; multi?: boolean; children?: ReactNode;
}) => (
  <div className={cn("rounded-[18px] border-2 bg-card transition-colors", on ? "border-brand" : "border-transparent")}>
    <button type="button" role={multi ? "checkbox" : "radio"} aria-checked={on} onClick={onClick} className="press flex min-h-[68px] w-full items-center gap-3 p-3.5 text-left">
      {icon}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-base font-semibold leading-snug">{title}</span>
        {sub && <span className="text-[13px] leading-snug text-muted-foreground">{sub}</span>}
      </span>
      {end && <span className="shrink-0 text-right text-sm font-semibold">{end}</span>}
      <span className={cn("grid h-6 w-6 shrink-0 place-items-center border-2", multi ? "rounded-md" : "rounded-full", on ? "border-brand bg-brand text-white" : "border-input")}>
        {on && <Check className="h-4 w-4" strokeWidth={3} />}
      </span>
    </button>
    {children}
  </div>
);

export const Stepper = ({ value, onChange, min = 1, max = 100000, step = 1, word, label }: {
  value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; word: string; label: string;
}) => {
  const { L } = useL();
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 100) / 100));
  return (
    <div className="flex flex-col gap-2">
    <h3 className="text-[17px] font-semibold">{label}</h3>
    <div className="flex items-center gap-3 rounded-[18px] bg-card p-3" role="group" aria-label={label}>
      <button type="button" aria-label={L("Punguza", "Less")} disabled={value <= min} onClick={() => onChange(clamp(value - step))} className="grid h-12 w-12 place-items-center rounded-full bg-inset disabled:opacity-40">
        <Minus className="h-5 w-5" />
      </button>
      <label className="flex flex-1 items-baseline justify-center gap-2">
        <input
          inputMode="decimal"
          aria-label={label}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={() => {
            const next = Number(text.replace(",", "."));
            onChange(Number.isFinite(next) && next > 0 ? clamp(next) : value);
            setText(String(value));
          }}
          className="w-[5ch] rounded-lg bg-transparent text-right text-[28px] font-medium tracking-tight"
        />
        <span className="text-lg text-muted-foreground">{word}</span>
      </label>
      <button type="button" aria-label={L("Ongeza", "More")} disabled={value >= max} onClick={() => onChange(clamp(value + step))} className="grid h-12 w-12 place-items-center rounded-full bg-inset disabled:opacity-40">
        <Plus className="h-5 w-5" />
      </button>
    </div>
    </div>
  );
};

export const fieldClass =
  "min-h-[52px] w-full rounded-2xl border border-input bg-card px-4 text-base text-ink outline-none placeholder:text-muted-foreground focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:bg-inset";

export const Field = ({ label, hint, error, children, name }: { label: string; hint?: ReactNode; error?: string; children: ReactNode; name?: string }) => (
  <label data-field={name} className="flex flex-col gap-1.5">
    <span className="text-[15px] font-semibold">{label}</span>
    {children}
    {error ? <span role="alert" className="text-[13px] font-semibold text-alert">{error}</span>
      : hint && <span className="text-[12.5px] leading-snug text-muted-foreground">{hint}</span>}
  </label>
);

/** The only style for explanations: one short line, small and grey, clearly apart from titles and buttons. */
export const Hint = ({ children, className }: { children: ReactNode; className?: string }) => (
  <p className={cn("text-[12.5px] leading-snug text-muted-foreground", className)}>{children}</p>
);

export const Note = ({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "amber" | "alert" | "good" }) => (
  <p
    role={tone === "alert" ? "alert" : undefined}
    className={cn(
      "rounded-2xl px-3.5 py-2.5 text-[13px] leading-snug",
      tone === "plain" && "bg-card text-muted-foreground",
      tone === "amber" && "bg-amber-tint text-amber-ink",
      tone === "alert" && "bg-alert-tint font-semibold text-alert",
      tone === "good" && "bg-brand-tint text-brand-deep",
    )}
  >
    {children}
  </p>
);

export const Bars = ({ total, done, tone = "brand" }: { total: number; done: number; tone?: "brand" | "amber" }) => (
  <span aria-hidden="true" className="flex gap-1">
    {Array.from({ length: total }, (_, i) => (
      <span key={i} className={cn("h-1.5 flex-1 rounded-full", i < done ? (tone === "amber" ? "bg-amber" : "bg-brand") : "bg-border")} />
    ))}
  </span>
);

export const Steps = ({ items }: { items: { label: ReactNode; when?: ReactNode; done: boolean; now?: boolean }[] }) => (
  <ol className="flex flex-col">
    {items.map((s, i) => (
      <li key={i} className="relative flex gap-3 pb-5 last:pb-0" aria-current={s.now ? "step" : undefined}>
        {i < items.length - 1 && <span className={cn("absolute left-[11px] top-6 h-full w-0.5", s.done ? "bg-brand" : "bg-border")} />}
        <span className={cn("z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2", s.done ? "border-brand bg-brand text-white" : s.now ? "border-brand bg-card" : "border-border bg-card")}>
          {s.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
        </span>
        <span className="flex flex-col">
          <span className={cn("text-[15px] leading-6", s.done || s.now ? "font-semibold" : "text-muted-foreground")}>{s.label}</span>
          {s.when && <span className="text-[13px] text-muted-foreground">{s.when}</span>}
        </span>
      </li>
    ))}
  </ol>
);

export const Lines = ({ rows }: { rows: { k: ReactNode; s?: ReactNode; v: ReactNode }[] }) => (
  <dl className="flex flex-col divide-y divide-border">
    {rows.map((r, i) => (
      <div key={i} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
        <dt className="min-w-0 text-[15px]">
          {r.k}
          {r.s && <span className="block text-[13px] leading-snug text-muted-foreground">{r.s}</span>}
        </dt>
        <dd className="max-w-[60%] text-right text-[15px] font-semibold tabular-nums">{r.v}</dd>
      </div>
    ))}
  </dl>
);

/** Grey shapes in the form of the page that is coming: a title, then cards with a picture and two lines. */
export const Loading = () => {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setShow(true), 120);
    return () => window.clearTimeout(timer);
  }, []);
  const { L } = useL();
  return (
    <div role="status" aria-label={L("Inapakia", "Loading")} className="flex flex-col gap-3">
      {show && (
        <>
          <div className="skeleton mt-2 h-8 w-2/5 rounded-xl" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex min-h-[88px] items-center gap-3 rounded-[18px] bg-card p-4">
              <div className="skeleton h-11 w-11 shrink-0 rounded-full" />
              <div className="flex flex-1 flex-col gap-2.5">
                <div className="skeleton h-4 w-3/5 rounded-lg" />
                <div className="skeleton h-3 w-4/5 rounded-lg" />
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
};

export const Failed = ({ retry }: { retry?: () => void }) => {
  const { L } = useL();
  return (
    <Card className="flex flex-col items-start gap-3">
      <p className="text-[15px]">{L("Hatukuweza kupakia. Angalia intaneti yako.", "We could not load this. Check your internet.")}</p>
      {retry && <Button small look="soft" onClick={retry}>{L("Jaribu tena", "Try again")}</Button>}
    </Card>
  );
};

/** Loading, failed, or the content. */
export const Load = <T,>({ q, children }: { q: { data?: T; isLoading: boolean; isError: boolean; refetch: () => unknown }; children: (data: T) => ReactNode }) =>
  q.data !== undefined ? <>{children(q.data)}</> : q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading />;

const MONO = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "A";

/** A person's photo, or their initials. Initials also cover a photo that fails to load. */
export const Face = ({ src, name, className }: { src?: string; name: string; className?: string }) => {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  return (
    <span className={cn("grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-card text-[15px] font-bold text-brand", className)}>
      {src && !broken ? <img src={src} alt="" onError={() => setBroken(true)} className="h-full w-full object-cover" /> : MONO(name)}
    </span>
  );
};

export const Photo = ({ src, fallback = "/photos/pilot.webp", alt = "", className }: { src?: string | null; fallback?: string; alt?: string; className?: string }) => {
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [src]);
  return <img src={!src || bad ? fallback : src} alt={alt} onError={() => setBad(true)} loading="lazy" className={cn("object-cover", className)} />;
};
