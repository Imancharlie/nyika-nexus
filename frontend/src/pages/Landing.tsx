import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUp, Award, Instagram, Linkedin, Mail, Medal, Menu, MessageCircle, Phone, Plus, Trophy, X, Youtube } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { useSite } from "@/hooks/useField";
import { dateRange, num, useL } from "@/lib/l";
import { formatTZS, cn } from "@/lib/utils";
import { prettyPhone } from "@/lib/api";
import { Face, Photo } from "@/app/kit";
import { Countdown } from "@/app/campaigns";
import { DroneIcon, ServiceIcon } from "@/app/icons";
import Contact from "@/site/Contact";
import Dots from "@/site/Dots";
import { Zoom } from "@/site/Lightbox";
import { Reveal, useReveal } from "@/site/Reveal";
import { COMPANY, PARTNERS, TAGLINE, faq } from "@/site/company";
import type { ServicePackage } from "@/types";

const wrap = "mx-auto w-full max-w-[1280px] px-[clamp(18px,3.4vw,48px)]";
const big = "text-[clamp(32px,4.2vw,56px)] font-bold leading-[1.1] tracking-[-.03em] [text-wrap:balance]";
const solid = "inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-brand px-6 text-[17px] font-bold text-white transition-colors hover:bg-brand-deep";
const gap = "py-[clamp(64px,8vw,112px)]";
const ghost = "inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-white/15 px-6 text-[17px] font-bold text-white backdrop-blur transition-colors hover:bg-white/25";

/** Shown when the server cannot be reached, so that the page still says what we do. */
const BASIC = [
  ["wadudu-magonjwa", "spray", "pest", "Kupulizia wadudu na magonjwa", "Pest and disease spraying", "Tiba ya wadudu, magonjwa ya mimea na magugu.", "Treatment for insects, plant diseases and weeds."],
  ["mbolea", "spray", "feed", "Kupulizia mbolea", "Fertiliser spraying", "Mbolea ya maji, inasambazwa sawasawa wakati zao linakua.", "Liquid fertiliser, spread evenly while your crop grows."],
  ["ramani-shamba", "map", "", "Ramani ya shamba na maji", "Farm and drainage map", "Jua ukubwa halisi, miteremko na mahali maji yanapokusanyika.", "Know your true size, slopes and where water collects."],
  ["uchambuzi-udongo", "soil", "", "Uchambuzi wa udongo", "Soil analysis", "Pima pH na virutubisho, ujue cha kuongeza.", "Test pH and nutrients, and learn what to add."],
].map(([id, kind, use, name, nameEn, description, descriptionEn]) => ({ id, kind, use, name, nameEn, description, descriptionEn, price: 0, unit: "acre" })) as unknown as ServicePackage[];

/** A photo that stays still while the page scrolls over it. Phones that cannot do this show it as a normal photo. */
const FixedBg = ({ src, srcSet, pos = "50% 50%", shade }: { src: string; srcSet?: string; pos?: string; shade: string }) => (
  <div aria-hidden="true" className="absolute inset-0 -z-10 [clip-path:inset(0)] motion-reduce:[clip-path:none]">
    <img src={src} srcSet={srcSet} sizes="100vw" alt="" style={{ objectPosition: pos }} className="fixed left-0 top-0 h-[100lvh] w-full object-cover motion-reduce:absolute motion-reduce:h-full" />
    <div className={cn("absolute inset-0", shade)} />
  </div>
);

const useScrolled = (after: number | (() => number)) => {
  const [on, setOn] = useState(false);
  const limit = useRef(after);
  limit.current = after;
  useEffect(() => {
    const f = () => setOn(window.scrollY > (typeof limit.current === "function" ? limit.current() : limit.current));
    f();
    window.addEventListener("scroll", f, { passive: true });
    window.addEventListener("resize", f);
    return () => { window.removeEventListener("scroll", f); window.removeEventListener("resize", f); };
  }, []);
  return on;
};

/** A round button on the right that takes the reader back to the top. */
const ToTop = () => {
  const { L } = useL();
  const show = useScrolled(900);
  return (
    <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} aria-label={L("Rudi juu", "Back to top")} tabIndex={show ? 0 : -1} aria-hidden={!show}
      className={cn("fixed right-4 z-30 grid h-12 w-12 place-items-center rounded-full bg-ink text-white shadow-lg transition-all duration-200 bottom-[calc(16px+env(safe-area-inset-bottom))] hover:bg-brand lg:bottom-6 lg:right-6", show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0")}>
      <ArrowUp className="h-5 w-5" />
    </button>
  );
};

const GALLERY: [string, string, string][] = [
  ["field", "Wakulima wakijifunza shambani", "Farmers learning in the field"],
  ["meeting", "Mkutano na wakulima", "A meeting with farmers"],
  ["farmers", "Tunaeleza huduma kwa wakulima", "Explaining our services to farmers"],
  ["team", "Timu yetu na droni", "Our team with a drone"],
  ["pilot", "Rubani wetu shambani", "Our pilot in the field"],
  ["drone-800", "Droni ikinyunyizia mazao", "A drone spraying crops"],
];

/** Shown while no campaign is planned: real photos of our work, in the same cards as the campaigns. */
const Gallery = () => {
  const { L } = useL();
  const shots = GALLERY.map(([file, sw, en]) => ({ src: `/photos/${file === "drone-800" ? "drone" : file}.webp`, caption: L(sw, en) }));
  return (
    <ul className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-3">
      {GALLERY.map(([file, sw, en], i) => (
        <li key={file}>
          <Reveal from={i % 2 ? "right" : "left"} delay={(i % 3) * 70} className="h-full">
            <figure className="flex h-full flex-col overflow-hidden rounded-[24px] bg-card">
              <Zoom shots={shots} start={i}><img loading="lazy" src={`/photos/${file}.webp`} alt="" className="h-40 w-full object-cover sm:h-56 lg:h-60" /></Zoom>
              <figcaption className="p-4 text-[15px] font-semibold leading-snug sm:p-5 sm:text-[17px]">{L(sw, en)}</figcaption>
            </figure>
          </Reveal>
        </li>
      ))}
    </ul>
  );
};

const Header = ({ links }: { links: [string, string][] }) => {
  const { L, lang } = useL();
  const { setLang } = useLanguage();
  const [open, setOpen] = useState(false);
  const scrolled = useScrolled(() => (document.getElementById("hero")?.offsetHeight ?? 600) - 90);
  const solid_ = scrolled || open;
  const other = lang === "sw" ? "en" : "sw";
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);
  return (
    <header className={cn("fixed inset-x-0 top-0 z-40 pt-[env(safe-area-inset-top)] transition-colors duration-200", solid_ ? "bg-background text-ink shadow-[0_1px_0_hsl(var(--border))]" : "bg-transparent text-white")}>
      <div className={cn(wrap, "flex h-[76px] items-center gap-2")}>
        <a href="#juu" className="flex min-h-12 items-center gap-2 text-[21px] font-bold tracking-tight"><img src="/brand/mark-color.png" alt="" className="h-8 w-auto rounded-md bg-white p-0.5" />Agrimika</a>
        <nav aria-label={L("Sehemu za ukurasa", "Page sections")} className="mx-auto hidden gap-1 lg:flex">
          {links.map(([id, label]) => <a key={id} href={`#${id}`} className={cn("flex min-h-11 items-center rounded-full px-4 text-[15px] font-semibold", solid_ ? "text-muted-foreground hover:text-ink" : "text-white/85 hover:text-white")}>{label}</a>)}
        </nav>
        <button type="button" lang={other} onClick={() => setLang(other)} aria-label={other === "en" ? "Switch to English" : "Badili kwa Kiswahili"} className={cn("ml-auto min-h-12 min-w-11 text-sm font-bold lg:ml-0", solid_ ? "text-brand" : "text-white")}>{other.toUpperCase()}</button>
        <Link to="/ingia" className={cn("hidden min-h-12 items-center rounded-2xl px-5 text-[15px] font-bold sm:flex", solid_ ? "bg-card" : "bg-white/15 backdrop-blur")}>{L("Ingia", "Log in")}</Link>
        <Link to="/jisajili" className="flex min-h-12 items-center rounded-2xl bg-brand px-5 text-[15px] font-bold text-white hover:bg-brand-deep">{L("Agiza", "Order")}</Link>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="menyu" aria-label={open ? L("Funga menyu", "Close menu") : L("Fungua menyu", "Open menu")} className="-mr-2 grid h-12 w-12 place-items-center lg:hidden">{open ? <X /> : <Menu />}</button>
      </div>
      {open && (
        <nav id="menyu" aria-label={L("Menyu", "Menu")} className={cn(wrap, "absolute inset-x-0 flex flex-col divide-y divide-border bg-background pb-6 text-ink shadow-lg lg:hidden")}>
          {links.map(([id, label]) => <a key={id} href={`#${id}`} onClick={() => setOpen(false)} className="flex min-h-14 items-center text-[20px] font-medium">{label}</a>)}
          <Link to="/ingia" className="flex min-h-14 items-center text-[20px] font-medium text-brand">{L("Ingia", "Log in")}</Link>
        </nav>
      )}
    </header>
  );
};

const ServiceCard = ({ s, i }: { s: ServicePackage; i: number }) => {
  const { L } = useL();
  const unit = s.unit === "acre" ? L("kwa ekari", "per acre") : s.unit === "sample" ? L("kwa sampuli", "per sample") : "";
  return (
    <li>
      <Reveal from={i % 2 ? "right" : "left"} delay={(i % 2) * 80} className="h-full">
      <Link to={`/huduma/${s.id}`} className="group relative isolate flex h-full flex-col gap-5 overflow-hidden rounded-[26px] bg-card p-6 transition-shadow hover:shadow-lg sm:p-7">
        <Dots />
        <span className="grid h-14 w-14 place-items-center rounded-full bg-brand-tint text-brand [&>svg]:h-7 [&>svg]:w-7"><ServiceIcon kind={s.kind} use={s.use} /></span>
        <span className="flex-1">
          <span className="block text-[22px] font-semibold leading-snug tracking-tight">{L(s.name, s.nameEn || s.name)}</span>
          <span className="mt-1.5 block text-[15px] leading-relaxed text-muted-foreground">{L(s.description, s.descriptionEn || s.description)}</span>
        </span>
        <span className="flex items-center justify-between gap-3 border-t border-border pt-4">
          <span className="text-[15px] font-semibold">{s.price > 0 ? <>{formatTZS(s.price)} <span className="text-[13px] font-normal text-muted-foreground">{unit}</span></> : <span className="text-[13px] font-normal text-muted-foreground">{L("Tunakupa bei kamili", "We quote the full price")}</span>}</span>
          <span className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-ink px-4 text-[14px] font-bold text-white transition-colors group-hover:bg-brand">{L("Agiza", "Order")} <ArrowRight className="h-4 w-4" /></span>
        </span>
      </Link>
      </Reveal>
    </li>
  );
};

const Phone_ = ({ src, alt, className }: { src: string; alt: string; className?: string }) => (
  <div className={cn("rounded-[38px] bg-ink p-2 shadow-2xl", className)}><Zoom icon={false} shots={[{ src, caption: alt }]}><img loading="lazy" src={src} alt="" width={375} height={760} className="h-auto w-full rounded-[31px]" /></Zoom></div>
);

/** The partner logos move slowly from right to left, without end. Anyone who asked for less motion sees them in rows. */
const Logos = () => {
  const row = (hidden: boolean) =>
    [0, 1].map((k) => (
      <ul key={`${hidden}${k}`} aria-hidden={hidden || k === 1 || undefined} className={cn("flex shrink-0 items-center", (hidden || k === 1) && "motion-reduce:hidden")}>
        {PARTNERS.map(([file, name]) => <li key={file} className="px-[clamp(24px,3.4vw,52px)]"><img loading="lazy" src={`/partners/${file}.webp`} alt={hidden || k === 1 ? "" : name} className="h-12 w-auto max-w-[150px] object-contain md:h-14" /></li>)}
      </ul>
    ));
  return (
    <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_7%,#000_93%,transparent)]">
      <div className="flex w-max motion-safe:animate-marquee motion-safe:hover:[animation-play-state:paused] motion-reduce:w-auto motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-y-4">
        {row(false)}{row(true)}
      </div>
    </div>
  );
};

const Honour = ({ Icon, year, title, line, i }: { Icon: typeof Trophy; year: string; title: string; line: string; i: number }) => {
  const r = useReveal(i % 2 ? "right" : "left", (i % 3) * 90);
  return (
    <li ref={r.ref} style={r.style} className={cn("relative isolate flex flex-col gap-5 overflow-hidden rounded-[26px] border border-white/20 bg-white/10 p-6 backdrop-blur-md", r.className)}>
      <Dots className="text-white opacity-40" />
      <span className="flex items-center justify-between"><span className="grid h-14 w-14 place-items-center rounded-full bg-lime text-brand-deep"><Icon className="h-7 w-7" strokeWidth={1.8} /></span><span className="text-[32px] font-bold leading-none tracking-tight text-lime tabular-nums">{year}</span></span>
      <span><span className="block text-[22px] font-semibold tracking-tight">{title}</span><span className="mt-1.5 block text-[14.5px] leading-relaxed text-white/80">{line}</span></span>
    </li>
  );
};

const social: Record<string, typeof Instagram> = { Instagram, LinkedIn: Linkedin, YouTube: Youtube };

const Landing = () => {
  const { L, lang } = useL();
  const { data: site } = useSite();
  const phone = site?.phone.replace(/\D/g, "") || COMPANY.phone;
  const wa = `https://wa.me/${phone}`;
  const services = site?.services.length ? site.services : BASIC;
  const numbers = site?.numbers;
  const quotes = site?.testimonials ?? [];
  const camps = site?.campaigns ?? [];
  const tagline = L(...TAGLINE);

  useEffect(() => {
    document.documentElement.classList.add("site");
    return () => document.documentElement.classList.remove("site");
  }, []);

  const links: [string, string][] = [
    ["huduma", L("Huduma", "Services")], ["kwa-nini", L("Kwa nini sisi", "Why us")], ["tuzo", L("Tuzo", "Awards")],
    ["maswali", L("Maswali", "Questions")], ["mawasiliano", L("Mawasiliano", "Contact")],
  ];
  const why: [string, string][] = [
    [L("Salama kwa mkulima", "Safe for the farmer"), L("Hakuna mtu anayebeba kemikali shambani. Droni inanyunyizia kutoka juu, kwa hiyo mkulima na wafanyakazi hawagusani na dawa moja kwa moja.", "Nobody carries chemicals through the field. The drone sprays from above, so the farmer and workers never handle the chemicals directly.")],
    [L("Gharama nafuu", "Affordable"), L("Gharama za uzalishaji ni nafuu kutokana na ufanisi unaopunguza upotevu wa dawa na mbolea, kwa sababu vinaenda mahali panapohitajika tu. Pia hakuna gharama ya vibarua.", "Production costs are lower because the precision cuts waste of pesticide and fertiliser, which go only where they are needed. There is also no labour cost.")],
    [L("Kwa muda mfupi", "In a short time"), L("Ekari nyingi zinahudumiwa kwa muda mfupi kuliko kwa mkono, hivyo kazi inafanyika kwa wakati unaofaa.", "Many acres are covered in far less time than by hand, so the work is done at the right moment.")],
    [L("Uhakika", "Reliable"), L("Teknolojia ya uhakika kwa mazao ya aina zote.", "Reliable technology for every type of crop.")],
  ];
  const steps: [string, string][] = [
    [L("Tuambie kuhusu shamba", "Tell us about the farm"), L("Mahali, zao na ekari.", "Place, crop and acres.")],
    [L("Tunathibitisha siku na bei", "We confirm day and price"), L("Unalipa baada ya kukubali.", "You pay after you agree.")],
    [L("Droni inaruka", "The drone flies"), L("Rubani wetu anafanya kazi yote.", "Our pilot does all the work.")],
    [L("Unapata ripoti", "You get a report"), L("Inabaki kwenye Shamba Langu.", "It stays in My Farm.")],
  ];
  const stats = ([[numbers?.customers, L("wateja tumewahudumia", "customers served")], [numbers?.acres, L("ekari tumezihudumia", "acres served")], [numbers?.regions, L("mikoa tumefika", "regions reached")]] as [number | null | undefined, string][]).filter(([n]) => n);
  const honours: [typeof Trophy, string, string, string][] = [
    [Trophy, "2026", "AGRA Awards", L("Ubunifu wa droni kwenye kilimo", "Drone innovation in agriculture")],
    [Award, "2026", "TALEEA", L("Uongozi, kilimo cha usahihi kwa AI, na teknolojia ya shamba", "Leadership, AI-driven precision agriculture, and farm technology")],
    [Medal, "2026", "Nane Nane", L("Rais Samia Suluhu Hassan alitembelea banda letu", "President Samia Suluhu Hassan visited our stand")],
  ];

  return (
    <div id="juu" className="min-h-dvh overflow-x-clip bg-background text-ink">
      <a href="#maudhui" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-ink focus:px-4 focus:py-3 focus:text-white">{L("Ruka hadi maudhui", "Skip to content")}</a>
      <Header links={links} />

      <main id="maudhui">
        <section id="hero" className="relative isolate flex min-h-[min(100svh,900px)] items-end text-white">
          <FixedBg src="/photos/drone.webp" srcSet="/photos/drone-800.webp 800w, /photos/drone.webp 1600w" pos="50% 35%" shade="bg-gradient-to-t from-black/85 via-black/35 to-black/60" />
          <div className={cn(wrap, "grid w-full items-end gap-x-12 gap-y-8 pb-[clamp(28px,5vw,64px)] pt-[140px] lg:grid-cols-[1.6fr_1fr]")}>
            <div>
              <h1 className="max-w-[17ch] text-[clamp(38px,6vw,84px)] font-extrabold leading-[1.05] tracking-[-.035em] [text-wrap:balance]">{L("Kilimo cha kisasa ni zaidi ya biashara. Ni Maisha.", "Modern farming is more than a business. It is Life.")}</h1>
              <p className="mt-6 max-w-[44ch] text-[18px] leading-relaxed text-white/85">{L("Teknolojia ya kisasa ya droni kwa bei nafuu, iliyosanifiwa na kuunganishwa Tanzania.", "Affordable advanced drone technology, designed and assembled in Tanzania.")}</p>
              <div className="mt-8 flex flex-wrap gap-2.5">
                <Link to="/jisajili" className={solid}><DroneIcon /> {L("Agiza huduma", "Order a service")}</Link>
                <a href={wa} target="_blank" rel="noreferrer" className={ghost}>WhatsApp</a>
              </div>
            </div>
            {camps[0] && (
              <Link to={`/kampeni/${camps[0].id}`} className="flex items-center gap-4 rounded-[22px] bg-white p-3 pr-5 text-ink lg:mb-1">
                <Countdown from={camps[0].startsOn} className="bg-brand-tint" />
                <span className="min-w-0 flex-1"><span className="block text-[18px] font-semibold leading-tight">{L(`Tunakuja ${camps[0].name}`, `Coming to ${camps[0].name}`)}</span><span className="text-[13px] text-muted-foreground">{dateRange(camps[0].startsOn, camps[0].endsOn, lang)}{camps[0].freeTransport && `. ${L("Usafiri bure", "Free transport")}`}</span></span>
                <ArrowRight className="h-5 w-5 shrink-0 text-brand" />
              </Link>
            )}
          </div>
        </section>

        <section id="huduma" className={cn(wrap, gap, "scroll-mt-20")}>
          <Reveal from="left" className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
            <div>
              <h2 className={big}>{L("Huduma zetu", "Our services")}</h2>
              <p className="mt-3 max-w-[48ch] text-[16px] leading-relaxed text-muted-foreground">{L("Dawa na mbolea, ramani na udongo. Tunafanya kazi, wewe unapumzika.", "Spraying, maps and soil tests. We do the work, you rest.")}</p>
            </div>
          </Reveal>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2">{services.map((s, i) => <ServiceCard key={s.id} s={s} i={i} />)}</ul>
          {(
            <div className="mt-[clamp(56px,7vw,96px)]">
              <Reveal from="left"><h3 className="mb-6 text-[clamp(24px,2.8vw,34px)] font-bold leading-tight tracking-[-.025em]">{L("Tunakuja shambani kwako", "Coming to your farm")}</h3></Reveal>
              {camps.length === 0 ? <Gallery /> : <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {camps.map((c, i) => (
                  <li key={c.id}><Reveal from={i % 2 ? "right" : "left"} delay={(i % 3) * 70} className="h-full">
                    <Link to={`/kampeni/${c.id}`} className="group flex h-full flex-col overflow-hidden rounded-[24px] bg-card">
                      <div className="relative"><Photo src={c.image} fallback={["/photos/field.webp", "/photos/meeting.webp", "/photos/farmers.webp"][i % 3]} className="h-52 w-full" /><Countdown from={c.startsOn} className="absolute right-3 top-3" /></div>
                      <div className="flex flex-1 items-end justify-between gap-3 p-5"><div><h4 className="text-[22px] font-semibold tracking-tight">{c.name}</h4><p className="text-[15px] font-medium">{dateRange(c.startsOn, c.endsOn, lang)}</p>{c.line && <p className="mt-1 text-[13px] text-muted-foreground">{L(c.line, c.lineEn || c.line)}</p>}</div><ArrowRight className="h-5 w-5 shrink-0 text-brand transition-transform motion-safe:group-hover:translate-x-1" /></div>
                    </Link>
                  </Reveal></li>
                ))}
              </ul>}
            </div>
          )}
        </section>

        <section id="kwa-nini" className="scroll-mt-20 bg-brand-deep text-white">
          <div className={cn(wrap, gap, "grid gap-x-[clamp(32px,6vw,96px)] gap-y-12 lg:grid-cols-[0.8fr_1.2fr]")}>
            <Reveal from="left" className="flex flex-col gap-8">
              <h2 className={cn(big, "max-w-[12ch]")}>{L("Kwa nini sisi?", "Why us?")}</h2>
              <Zoom shots={[{ src: "/photos/pilot.webp", caption: L("Rubani wa Agrimika akiwa na droni shambani", "An Agrimika pilot with a drone in the field") }]}><img loading="lazy" src="/photos/pilot.webp" alt="" className="h-[320px] w-full rounded-[28px] object-cover object-[50%_40%] lg:h-[480px]" /></Zoom>
            </Reveal>
            <Reveal from="right" className="flex flex-col gap-12">
              <dl className="grid gap-x-10 gap-y-9 sm:grid-cols-2">
                {why.map(([t, d]) => <div key={t}><dt className="text-[21px] font-semibold tracking-tight text-lime">{t}</dt><dd className="mt-2 text-[15px] leading-relaxed text-white/80">{d}</dd></div>)}
              </dl>
              <div className="border-t border-white/20 pt-10">
                <h3 className="text-[15px] font-bold text-lime">{L("Jinsi tunavyofanya kazi", "How we work")}</h3>
                <ol className="mt-6 grid gap-x-8 gap-y-8 sm:grid-cols-2">
                  {steps.map(([t, d], i) => (
                    <li key={t} className="flex gap-4"><span className="text-[36px] font-bold leading-none tracking-tight text-lime">{i + 1}</span><span><span className="block text-[18px] font-semibold leading-snug">{t}</span><span className="mt-1 block text-[14px] leading-relaxed text-white/75">{d}</span></span></li>
                  ))}
                </ol>
              </div>
              <div><Link to="/jisajili" className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-lime px-6 text-[17px] font-bold text-ink transition-colors hover:bg-white"><DroneIcon /> {L("Agiza huduma", "Order a service")}</Link></div>
            </Reveal>
          </div>
        </section>

        <section className={cn(wrap, "pt-[clamp(56px,7vw,96px)]")}>
          <div className="grid items-center gap-x-12 gap-y-10 overflow-hidden rounded-[32px] bg-brand-tint px-[clamp(24px,5vw,72px)] pt-[clamp(36px,5vw,72px)] lg:grid-cols-2">
            <Reveal from="left" className="lg:pb-[clamp(36px,5vw,72px)]">
              <h2 className={cn(big, "max-w-[14ch] text-brand-deep")}>{L("Shamba lako, kwenye simu yako", "Your farm, on your phone")}</h2>
              <p className="mt-5 max-w-[40ch] text-[16px] leading-relaxed text-brand-deep/85">{L("Fuatilia oda, soma ripoti za shamba na jifunze kwenye Agrilearn. Kwa Kiswahili au English.", "Follow orders, read your farm reports and learn on Agrilearn. In Kiswahili or English.")}</p>
              <Link to="/jisajili" className={cn(solid, "mt-7")}>{L("Jisajili bure", "Sign up free")}</Link>
              <p className="mt-4 text-[12.5px] text-brand-deep/75">{L("Picha zinaonyesha shamba la mfano.", "Pictures show a sample farm.")}</p>
            </Reveal>
            <Reveal from="right" className="flex h-[300px] items-start justify-center gap-4 sm:h-[400px] md:h-[480px]">
              <Phone_ src={`/photos/app-farm-${lang}.webp`} alt={L("Ukurasa wa Shamba Langu kwenye programu", "The My Farm page in the app")} className="w-[46%] max-w-[250px]" />
              <Phone_ src={`/photos/app-report-${lang}.webp`} alt={L("Mfano wa ripoti ya kunyunyizia kwenye programu", "A sample spraying report in the app")} className="mt-14 w-[46%] max-w-[250px]" />
            </Reveal>
          </div>
        </section>

        <section id="tuzo" className="relative isolate mt-[clamp(56px,7vw,96px)] scroll-mt-0 text-white">
          <FixedBg src="/photos/meeting.webp" pos="50% 60%" shade="bg-gradient-to-b from-brand-deep/90 via-brand-deep/80 to-black/85" />
          <div className={cn(wrap, gap)}>
            <Reveal from="left">
            <p className="flex items-center gap-2 text-[15px] font-bold text-lime"><Trophy className="h-5 w-5" /> {L("Kazi yetu imetambuliwa", "Recognised for our work")}</p>
            <h2 className="mt-4 max-w-[16ch] text-[clamp(36px,5.4vw,72px)] font-extrabold leading-[1.06] tracking-[-.035em] [text-wrap:balance]">{L("Mazao yenye afya, kwa nguvu ya droni.", "Healthy crops, powered by drones.")}</h2>
            <p className="mt-6 max-w-[56ch] text-[17px] leading-relaxed text-white/80">{L("Agrimika ni bidhaa ya Nyika Venture, kampuni ya Kitanzania. Tunatumia droni, data za ramani na AI kusaidia wakulima kufanya maamuzi bora.", "Agrimika is a product of Nyika Venture, a Tanzanian company. We use drones, map data and AI to help farmers make better decisions.")}</p>
            </Reveal>
            <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {honours.map(([Icon, year, title, line], i) => <Honour key={title} Icon={Icon} year={year} title={title} line={line} i={i} />)}
            </ul>
            <Reveal from="right" className="mt-4"><figure className="relative overflow-hidden rounded-[28px]">
              <Zoom icon="top" shots={[{ src: "/photos/nanenane.webp", caption: L("Banda letu kwenye maonesho ya Nane Nane 2026, Rais Samia Suluhu Hassan akiwa amelitembelea", "Our stand at the Nane Nane 2026 show, visited by President Samia Suluhu Hassan") }]}><img loading="lazy" src="/photos/nanenane.webp" alt="" className="h-[260px] w-full object-cover object-[50%_30%] sm:h-[380px] lg:h-[460px]" /></Zoom>
              <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-6 pb-5 pt-16 text-[13px] leading-snug text-white/90">{L("Rais Samia Suluhu Hassan kwenye banda letu, Nane Nane 2026", "President Samia Suluhu Hassan at our stand, Nane Nane 2026")}</figcaption>
            </figure></Reveal>
            <Reveal from="left" className="mt-12 flex flex-wrap items-center justify-between gap-x-12 gap-y-8">
              {stats.length > 0 && (
                <dl className="flex flex-wrap gap-x-[clamp(32px,6vw,88px)] gap-y-6">
                  {stats.map(([n, label]) => <div key={label} className="flex flex-col-reverse"><dt className="mt-1 text-[15px] text-white/75">{label}</dt><dd className="text-[clamp(44px,5.6vw,72px)] font-bold leading-none tracking-[-.035em] text-lime tabular-nums">{num(n!)}</dd></div>)}
                </dl>
              )}
              <div className="flex flex-wrap gap-2.5">
                <Link to="/jisajili" className={solid}><DroneIcon /> {L("Agiza huduma", "Order a service")}</Link>
                <a href={wa} target="_blank" rel="noreferrer" className={ghost}>WhatsApp</a>
              </div>
            </Reveal>
          </div>
        </section>

        <section aria-label={L("Washirika", "Partners")} className="pt-[clamp(40px,5vw,72px)]">
          <h2 className="mb-6 text-center text-[15px] text-muted-foreground">{L("Washirika na wafadhili wetu", "Our partners and sponsors")}</h2>
          <div className="bg-card py-8"><Logos /></div>
        </section>

        {quotes.length > 0 && (
          <section className={cn(wrap, "pt-[clamp(64px,8vw,112px)]")}>
            <h2 className={cn(big, "mb-9")}>{L("Wateja wetu wanasema", "What our customers say")}</h2>
            <ul className={cn("grid gap-4", quotes.length > 1 && "md:grid-cols-2", quotes.length > 2 && "lg:grid-cols-3")}>
              {quotes.map((t) => (
                <li key={t.id}><figure className="relative isolate flex h-full flex-col justify-between gap-8 overflow-hidden rounded-[24px] bg-card p-7">
                  <Dots />
                  <blockquote className={cn("leading-relaxed", quotes.length === 1 ? "text-[clamp(22px,2.6vw,32px)] tracking-tight" : "text-[18px]")}>{L(`“${t.text}”`, `“${t.textEn || t.text}”`)}</blockquote>
                  <figcaption className="flex items-center gap-3"><Face src={t.photo ?? undefined} name={t.name} className="bg-brand-tint" /><span><span className="block font-semibold">{t.name}</span><span className="block text-[13px] text-muted-foreground">{t.about}</span></span></figcaption>
                </figure></li>
              ))}
            </ul>
          </section>
        )}

        <section id="maswali" className={cn(wrap, gap, "scroll-mt-20")}>
          <div className="grid gap-x-[clamp(32px,6vw,96px)] gap-y-10 lg:grid-cols-[1fr_1.6fr]">
            <Reveal from="left" className="lg:sticky lg:top-28 lg:self-start">
              <h2 className={big}>{L("Maswali ya mara kwa mara", "Common questions")}</h2>
              <a href={wa} target="_blank" rel="noreferrer" className="mt-5 inline-flex min-h-11 items-center text-[16px] font-bold text-brand">{L("Uliza swali lingine", "Ask another question")}</a>
            </Reveal>
            <Reveal from="right" className="border-b border-border">
              {faq(site?.ownDayAcres ?? 10).map(({ q, a }) => (
                <details key={q[0]} className="group border-t border-border">
                  <summary className="flex min-h-[72px] cursor-pointer list-none items-center justify-between gap-4 py-4 text-[18px] font-semibold tracking-tight [&::-webkit-details-marker]:hidden">{L(q[0], q[1])}<Plus className="h-5 w-5 shrink-0 text-brand transition-transform group-open:rotate-45" /></summary>
                  <p className="max-w-[62ch] pb-6 text-[16px] leading-relaxed text-muted-foreground">{L(a[0], a[1])}</p>
                </details>
              ))}
            </Reveal>
          </div>
        </section>

        <section id="mawasiliano" className={cn(wrap, "scroll-mt-20 pb-[clamp(56px,7vw,96px)]")}>
          <Reveal from="left"><h2 className={cn(big, "mb-9")}>{L("Wasiliana nasi", "Contact us")}</h2></Reveal>
          <Contact site={site} phone={phone} />
        </section>

        <section id="mahali" className={cn(wrap, "scroll-mt-20 pb-[clamp(64px,8vw,112px)]")}>
          <Reveal from="left"><h2 className={cn(big, "mb-9")}>{L("Tunapatikana wapi", "Where to find us")}</h2></Reveal>
          <Reveal from="right"><div className="relative overflow-hidden rounded-[28px] bg-card">
            <iframe title={L("Ramani ya Nyika Venture HQ, Masaki", "Map of Nyika Venture HQ, Masaki")} src={COMPANY.map} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="h-[360px] w-full border-0 bg-inset md:h-[480px]" />
            <div className="flex flex-col gap-3 p-6 md:absolute md:left-5 md:top-5 md:w-[340px] md:rounded-[22px] md:bg-white md:shadow-xl">
              <h3 className="text-[22px] font-semibold leading-tight tracking-tight">Nyika Venture HQ</h3>
              <address className="text-[16px] font-medium not-italic leading-relaxed">{COMPANY.address.map((a) => <span key={a} className="block">{a}</span>)}</address>
              <a href={COMPANY.directions} target="_blank" rel="noreferrer" className={cn(solid, "min-h-12 text-[16px]")}>{L("Nielekeze ofisini", "Get directions")}</a>
            </div>
          </div></Reveal>
        </section>
      </main>

      <footer className="border-t border-border bg-card">
        <div className={cn(wrap, "pb-6 pt-14")}>
          <div className="grid grid-cols-2 gap-x-10 gap-y-10 lg:grid-cols-[1.7fr_1fr_1fr_1.3fr]">
            <div className="col-span-2 lg:col-span-1">
              <a href="#juu" aria-label="Agrimika" className="inline-flex items-center gap-2.5 text-[26px] font-bold tracking-tight"><img src="/brand/mark-color.png" alt="" className="h-10 w-auto" />Agrimika</a>
              <p className="mt-4 max-w-[28ch] text-[18px] font-medium leading-snug tracking-tight">{tagline}</p>
              <ul aria-label={L("Tufuate", "Follow us")} className="mt-6 flex flex-wrap gap-2.5">
                {COMPANY.social.map(([name, url]) => { const Icon = social[name]; return <li key={name}><a href={url} target="_blank" rel="noreferrer" aria-label={name} className="grid h-12 w-12 place-items-center rounded-full bg-background text-ink transition-colors hover:bg-brand hover:text-white"><Icon className="h-[22px] w-[22px]" strokeWidth={1.8} /></a></li>; })}
                <li><a href={wa} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="grid h-12 w-12 place-items-center rounded-full bg-background text-ink transition-colors hover:bg-brand hover:text-white"><MessageCircle className="h-[22px] w-[22px]" strokeWidth={1.8} /></a></li>
                <li><a href={`mailto:${COMPANY.email}`} aria-label={L("Barua pepe", "Email")} className="grid h-12 w-12 place-items-center rounded-full bg-background text-ink transition-colors hover:bg-brand hover:text-white"><Mail className="h-[22px] w-[22px]" strokeWidth={1.8} /></a></li>
              </ul>
            </div>
            <FootList title="Agrimika">{[...links, ["mahali", L("Mahali", "Location")] as [string, string]].map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}</FootList>
            <FootList title={L("Programu", "App")}><Link to="/jisajili">{L("Jisajili", "Sign up")}</Link><Link to="/ingia">{L("Ingia", "Log in")}</Link><a href={COMPANY.site} target="_blank" rel="noreferrer">Nyika Venture</a></FootList>
            <div className="col-span-2 lg:col-span-1">
              <h3 className="text-[14px] text-muted-foreground">{L("Mawasiliano", "Contact")}</h3>
              <div className="mt-2 flex flex-col [&>a]:flex [&>a]:min-h-11 [&>a]:items-center [&>a]:gap-2.5 [&>a]:text-[16px] [&>a]:font-medium [&>a:hover]:text-brand [&>a>svg]:h-[18px] [&>a>svg]:w-[18px] [&>a>svg]:text-brand">
                <a href={`tel:+${phone}`}><Phone /> <span className="tabular-nums">{prettyPhone(`+${phone}`)}</span></a>
                <a href={`mailto:${COMPANY.email}`}><Mail /> <span className="break-all">{COMPANY.email}</span></a>
              </div>
              <address className="mt-2 text-[14px] not-italic leading-relaxed text-muted-foreground">{COMPANY.address.slice(1, 3).join(", ")}</address>
            </div>
          </div>
          <div className="mt-12 flex flex-wrap items-center justify-between gap-x-8 gap-y-1 border-t border-border pt-4 text-[13px] text-muted-foreground">
            <span>© {new Date().getFullYear()} Nyika Venture</span>
            <span>{L("Imetengenezwa Tanzania", "Made in Tanzania")}</span>
          </div>
        </div>
      </footer>
      <ToTop />
    </div>
  );
};

const FootList = ({ title, children }: { title: string; children: ReactNode }) => (
  <div>
    <h3 className="text-[14px] text-muted-foreground">{title}</h3>
    <div className="mt-2 flex flex-col [&>a]:flex [&>a]:min-h-11 [&>a]:items-center [&>a]:text-[16px] [&>a]:font-medium [&>a:hover]:text-brand">{children}</div>
  </div>
);

export default Landing;
