import { lazy, Suspense } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ListOrdered } from "lucide-react";
import { usePackages, useServiceRequests } from "@/hooks/useApi";
import { useCampaigns } from "@/hooks/useField";
import { useAuth } from "@/context/AuthContext";
import { useL, dateRange } from "@/lib/l";
import { formatTZS } from "@/lib/utils";
import { Card, Load, Row, Title, Hint } from "@/app/kit";
import { CampaignSlide, Slides } from "@/app/campaigns";
import { ServiceIcon } from "@/app/icons";

const ServiceManage = lazy(() => import("@/admin/ServiceManage"));

const unitWord = (u: string, L: (a: string, b: string) => string) => (u === "acre" ? L("kwa ekari", "per acre") : u === "sample" ? L("kwa sampuli", "per sample") : "");

const Huduma = () => {
  const { user } = useAuth();
  const { L, lang } = useL();
  const [params] = useSearchParams();
  const packages = usePackages();
  const camps = useCampaigns();
  const orders = useServiceRequests();
  const camp = camps.data?.find((c) => c.id === params.get("kampeni"));
  const open = (orders.data ?? []).filter((o) => !["imekamilika", "imeghairiwa"].includes(o.status)).length;
  const query = camp ? `?kampeni=${camp.id}` : "";

  return (
    <>
      <Title
        action={
          <Link to={user?.isStaff ? "/admin/oda" : "/oda"} className="relative flex min-h-12 items-center gap-2 rounded-full bg-card px-4 text-sm font-bold text-brand">
            <ListOrdered className="h-5 w-5" strokeWidth={1.8} /> {user?.isStaff ? L("Oda", "Orders") : L("Oda zangu", "My orders")}
            {open > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-alert px-1 text-[11px] text-white">{open}</span>}
          </Link>
        }
      >
        {L("Huduma", "Services")}
      </Title>

      {user?.isStaff && <Suspense fallback={null}><ServiceManage /></Suspense>}

      {!camp && camps.data && camps.data.length > 0 && (
        <Slides label={L("Kampeni", "Campaigns")}>
          {camps.data.map((c, i) => (hidden: boolean) => <CampaignSlide key={c.id} c={c} i={i} hidden={hidden} to={`/kampeni/${c.id}`} />)}
        </Slides>
      )}
      {camp && (
        <Card className="flex flex-col gap-0.5">
          <h2 className="text-lg font-semibold">{L(`Kampeni ya ${camp.name}`, `${camp.name} campaign`)}</h2>
          <Hint>{dateRange(camp.startsOn, camp.endsOn, lang)}</Hint>
        </Card>
      )}

      <h2 className="mt-2 text-[17px] font-semibold">{camp ? L("Chagua unachohitaji", "Choose what you need") : L("Huduma zetu", "Our services")}</h2>
      <Load q={packages}>
        {(list) => (
          <div className="grid gap-3 lg:grid-cols-2">
            {list.map((p) => {
              const price = camp?.pricePerAcre && p.kind === "spray" ? camp.pricePerAcre : p.price;
              return (
                <Row key={p.id} to={`/huduma/${p.id}${query}`} icon={<ServiceIcon kind={p.kind} use={p.use} />} title={L(p.name, p.nameEn || p.name)} sub={<>{L(p.description, p.descriptionEn || p.description)}<span className="mt-1 block text-[14px] font-semibold text-ink">{price ? <>{formatTZS(price)} <span className="text-[12.5px] font-normal text-muted-foreground">{unitWord(p.unit, L)}</span></> : L("Bei tunathibitisha", "Price on request")}</span></>} />
              );
            })}
          </div>
        )}
      </Load>
    </>
  );
};

export default Huduma;
