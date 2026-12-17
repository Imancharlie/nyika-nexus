import { Link } from "react-router-dom";
import { Pause, Play } from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useArticles, useCategories } from "@/hooks/useApi";
import { useCampaigns, useFarms } from "@/hooks/useField";
import { useServiceRequests } from "@/hooks/useApi";
import { acreText, useL, num } from "@/lib/l";
import { Bars, ButtonLink, Card, H2, Loading, Photo, Row, Title } from "@/app/kit";
import { OrderCard } from "@/app/orders";
import { readDraft } from "@/app/FarmForm";
import { CampaignSlide, Slides } from "@/app/campaigns";
import { DroneIcon } from "@/app/icons";

const AdminHome = lazy(() => import("@/admin/AdminHome"));

const greeting = (L: (a: string, b: string) => string) => {
  const h = new Date().getHours();
  return h < 12 ? L("Habari za asubuhi", "Good morning") : h < 17 ? L("Habari za mchana", "Good afternoon") : L("Habari za jioni", "Good evening");
};

const Learn = () => {
  const { L } = useL();
  const { data: articles = [] } = useArticles();
  const { data: cats = [] } = useCategories();
  const [at, setAt] = useState(0);
  const [on, setOn] = useState(true);
  const list = articles.slice(0, 4);
  useEffect(() => {
    if (!on || list.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => setAt((i) => (i + 1) % list.length), 7000);
    return () => window.clearTimeout(t);
  }, [at, on, list.length]);
  if (!list.length) return null;
  const a = list[at] ?? list[0];
  return (
    <>
      <div className="mt-2 flex min-h-11 items-center justify-between">
        <h2 className="text-[17px] font-semibold">{L("Kutoka Agrilearn", "From Agrilearn")}</h2>
        <button type="button" onClick={() => setOn((v) => !v)} aria-label={on ? L("Simamisha", "Pause") : L("Endelea", "Play")} className="grid h-11 w-11 place-items-center text-muted-foreground">
          {on ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        </button>
      </div>
      <Link to={`/jifunze/${a.id}`} className="flex flex-col rounded-[18px] bg-card p-1.5">
        <Photo src={a.image} fallback="/photos/field.webp" className="h-[170px] w-full rounded-[14px]" />
        <span className="flex flex-col gap-1 px-2.5 pb-2 pt-3.5">
          <span className="text-lg font-semibold leading-snug tracking-tight">{L(a.title, a.titleEn)}</span>
          <span className="text-[13px] text-muted-foreground">{cats.find((c) => c.id === a.categoryId)?.name}, {L(`dakika ${a.readTime} kusoma`, `${a.readTime} min read`)}</span>
        </span>
      </Link>
    </>
  );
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

const FarmerHome = () => {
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
      <Title>{greeting(L)}, {user?.firstName || user?.username}</Title>

      {camps.data && camps.data.length > 0 && (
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
