import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useArticles, useCategories } from "@/hooks/useApi";
import { useCampaigns, useFarms } from "@/hooks/useField";
import { useServiceRequests } from "@/hooks/useApi";
import { acreText, useL, num } from "@/lib/l";
import { Bars, ButtonLink, Card, H2, Loading, Photo, Row } from "@/app/kit";
import { OrderCard } from "@/app/orders";
import { readDraft } from "@/app/FarmForm";
import { CampaignSlide, HeroSlide, Slides } from "@/app/campaigns";
import { DroneIcon } from "@/app/icons";

const AdminHome = lazy(() => import("@/admin/AdminHome"));

const greeting = (L: (a: string, b: string) => string) => {
  const h = new Date().getHours();
  return h < 12 ? L("Habari za asubuhi", "Good morning") : h < 17 ? L("Habari za mchana", "Good afternoon") : L("Habari za jioni", "Good evening");
};

/** From the start of one card to the start of the next. */
const stepOf = (el: HTMLElement) => {
  const [a, b] = Array.from(el.children) as HTMLElement[];
  return a && b ? b.offsetLeft - a.offsetLeft : 1;
};
const slideTo = (el: HTMLElement | null, i: number) => el?.scrollTo({ left: i * stepOf(el), behavior: "smooth" });

/** Articles in a row that slides sideways. It moves by itself until the farmer moves it. */
const Learn = () => {
  const { L } = useL();
  const { data: articles = [] } = useArticles();
  const { data: cats = [] } = useCategories();
  const row = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState(0);
  const [edge, setEdge] = useState({ start: true, end: false });
  const [auto, setAuto] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const list = articles.slice(0, 6);
  const n = list.length;

  const go = (i: number) => slideTo(row.current, i);
  const look = () => {
    const el = row.current;
    if (!el) return;
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    setEdge({ start: el.scrollLeft < 4, end });
    setAt(Math.min(n - 1, Math.round(el.scrollLeft / stepOf(el))));
  };
  useEffect(() => {
    if (!auto || n < 2) return;
    const t = window.setTimeout(() => slideTo(row.current, edge.end ? 0 : at + 1), 5000);
    return () => window.clearTimeout(t);
  }, [at, auto, n, edge.end]);

  if (!n) return null;
  const stop = () => setAuto(false);
  const arrow = "grid h-11 w-11 place-items-center rounded-full bg-card text-ink transition-opacity disabled:opacity-35";
  return (
    <section aria-label={L("Kutoka Agrilearn", "From Agrilearn")}>
      <div className="mt-2 flex min-h-11 items-center justify-between gap-2">
        <h2 className="text-[17px] font-semibold">{L("Kutoka Agrilearn", "From Agrilearn")}</h2>
        <span className="flex items-center gap-2">
          <Link to="/jifunze" className="flex min-h-11 items-center text-[14px] font-bold text-brand">{L("Tazama zote", "See all")}</Link>
          <button type="button" disabled={edge.start} onClick={() => { stop(); go(at - 1); }} aria-label={L("Makala zilizopita", "Previous articles")} className={`${arrow} hidden lg:grid`}><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" disabled={edge.end} onClick={() => { stop(); go(at + 1); }} aria-label={L("Makala zinazofuata", "Next articles")} className={`${arrow} hidden lg:grid`}><ChevronRight className="h-5 w-5" /></button>
        </span>
      </div>
      <ul ref={row} onScroll={look} onTouchStart={stop} onWheel={stop} onPointerDown={stop} onFocus={stop}
        className="-mx-4 mt-1.5 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain scroll-px-4 px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:scroll-px-0 lg:px-0 [&::-webkit-scrollbar]:hidden">
        {list.map((a) => (
          <li key={a.id} className="w-[82%] max-w-[320px] shrink-0 snap-start">
            <Link to={`/jifunze/${a.id}`} className="flex h-full flex-col rounded-[18px] bg-card p-1.5">
              <Photo src={a.image} fallback="/photos/field.webp" className="h-[170px] w-full rounded-[14px]" />
              <span className="flex flex-col gap-1 px-2.5 pb-2 pt-3.5">
                <span className="text-lg font-semibold leading-snug tracking-tight">{L(a.title, a.titleEn)}</span>
                <span className="text-[13px] text-muted-foreground">{cats.find((c) => c.id === a.categoryId)?.name}, {L(`dakika ${a.readTime} kusoma`, `${a.readTime} min read`)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {n > 1 && (
        <div aria-hidden="true" className="mt-3 flex justify-center gap-1.5 lg:hidden">
          {list.map((a, i) => <span key={a.id} className={`h-2 rounded-full transition-all ${i === (edge.end ? n - 1 : at) ? "w-5 bg-brand" : "w-2 bg-[#AEB4B7]"}`} />)}
        </div>
      )}
    </section>
  );
};

const HERO_ARTICLE = "kupanda-mahindi-sahihi";

/** Shown under the greeting while there is no campaign to announce. */
const Hero = () => {
  const { L } = useL();
  const { data: articles = [] } = useArticles();
  const a = articles.find((x) => x.id === HERO_ARTICLE) ?? articles[0];
  const slides = [
    (hidden: boolean) => (
      <HeroSlide hidden={hidden} to="/huduma" src="/photos/drone.webp" srcSet="/photos/drone-800.webp 800w, /photos/drone.webp 1600w" pos="50% 35%"
        title={L("Mazao yenye afya, kwa nguvu ya droni", "Healthy crops, powered by drones")}
        line={L("Tunanyunyizia dawa na mbolea shambani kwako.", "We spray pesticide and fertiliser on your farm.")} action={L("Tazama huduma", "See services")} />
    ),
  ];
  if (a) slides.push((hidden) => <HeroSlide hidden={hidden} to={`/jifunze/${a.id}`} src={a.image} title={L(a.title, a.titleEn)} line={L(a.description, a.descriptionEn)} action={L("Soma makala", "Read article")} />);
  return <Slides label={L("Karibu Agrimika", "Welcome to Agrimika")}>{slides}</Slides>;
};

/** The farm steps were skipped or left half way: say so, and show how far the farmer got. */
const Unfinished = () => {
  const { L } = useL();
  const draft = readDraft();
  const done = draft ? draft.step - 1 : 0;
  return (
    <Card className="flex flex-col gap-3">
      <div>
        <h3 className="text-[17px] font-semibold">{draft ? L("Maliza kuongeza shamba lako", "Finish adding your farm") : L("Ongeza shamba lako", "Add your farm")}</h3>
        <p className="mt-1 text-[12.5px] leading-snug text-muted-foreground">{draft ? L(`Umefika hatua ${draft.step} kati ya 3.`, `You are at step ${draft.step} of 3.`) : L("Dakika mbili. Tunapendekeza bidhaa sahihi.", "Two minutes. We can suggest the right products.")}</p>
      </div>
      <Bars total={3} done={done} />
      <ButtonLink to="/shamba/ongeza">{draft ? L("Endelea", "Continue") : L("Anza", "Start")}</ButtonLink>
    </Card>
  );
};

export const FarmerHome = () => {
  const { user } = useAuth();
  const { lang, L } = useL();
  const camps = useCampaigns();
  const orders = useServiceRequests();
  const farms = useFarms();
  const live = (orders.data ?? []).filter((o) => !["imekamilika", "imeghairiwa"].includes(o.status));
  const farm = farms.data?.[0];
  const check = farm?.reports.find((r) => r.kind === "health");

  return (
    <>
      <div className="mt-2 flex flex-col gap-0.5">
        <p className="text-[16px] font-medium text-muted-foreground">{greeting(L)}</p>
        <h1 className="text-[32px] font-bold leading-[1.08] tracking-[-.04em]">{user?.firstName || user?.username}</h1>
      </div>

      {camps.isLoading ? <div aria-hidden="true" className="h-[230px] rounded-[20px] bg-card md:h-[300px]" /> : !camps.data?.length ? <Hero /> : (
        <Slides label={L("Kampeni", "Campaigns")}>
          {camps.data.map((c, i) => (hidden: boolean) => <CampaignSlide key={c.id} c={c} i={i} hidden={hidden} to={`/kampeni/${c.id}`} />)}
        </Slides>
      )}

      <div className="grid gap-x-6 gap-y-3.5 lg:grid-cols-2 lg:items-start">
        <div className="flex min-w-0 flex-col gap-3.5">
      <H2 to={live.length ? "/oda" : undefined} link={L("Tazama zote", "See all")}>{L("Oda zako", "Your orders")}</H2>
      {orders.isLoading ? <Loading /> : live.length === 0 ? (
        <Card className="flex flex-col gap-3">
          <div>
            <h3 className="text-[17px] font-semibold">{L("Bado huna oda", "No orders yet")}</h3>
            <p className="mt-1 text-[12.5px] leading-snug text-muted-foreground">{L("Utaona kila hatua hapa.", "You will see every step here.")}</p>
          </div>
          <ButtonLink to="/huduma"><DroneIcon /> {L("Agiza huduma", "Order a service")}</ButtonLink>
        </Card>
      ) : (
        <>
          {live.slice(0, 3).map((o) => <OrderCard key={o.pk} o={o} />)}
          <ButtonLink to="/huduma"><DroneIcon /> {L("Agiza huduma", "Order a service")}</ButtonLink>
        </>
      )}
        </div>
        <div className="flex min-w-0 flex-col gap-3.5">
      <H2 to="/shamba" link={L("Fungua Shamba Langu", "Open My Farm")}>{L("Shamba lako", "Your farm")}</H2>
      {farms.isLoading ? <Loading /> : farm ? (
        <Row to="/shamba" title={check ? check.title : farm.name} sub={check ? L("Ripoti mpya ya afya ya mazao", "New crop health report") : `${acreText(farm.acres, lang)}${farm.place ? `, ${farm.place}` : ""}`} />
      ) : (
        <Unfinished />
      )}
        </div>
      </div>

      <Learn />
    </>
  );
};

const Nyumbani = () => {
  const { user } = useAuth();
  return user?.isStaff ? <Suspense fallback={<Loading />}><AdminHome /></Suspense> : <FarmerHome />;
};

export default Nyumbani;
