import { Link } from "react-router-dom";
import { Ban, ClipboardCheck, CreditCard, HelpCircle, ListOrdered, Smartphone, Sprout, Users } from "lucide-react";
import { useL, weekday } from "@/lib/l";
import { Badge, Bars, Card, H2, Hint, Load, Row, Title } from "@/app/kit";
import { cn } from "@/lib/utils";
import { useAdminQuery } from "./lib";

export type Work = {
  farmers: number; activeOrders: number; plannedAcres: number; cancelled: number;
  orders: number; payments: number; fieldPayments: number; groups: number; questions: number; reports: number; tickets: number; shopOrders: number;
  next: { day: string; acres: number; stops: { pk: number; name: string; place: string; service: string; serviceEn: string; acres: number }[] } | null;
  setup: string[];
};

export const useWork = () => useAdminQuery<Work>("/admin/work/");

const SETUP: Record<string, [string, string, string]> = {
  prices: ["Weka bei za huduma", "Set service prices", "/admin/bei"],
  transport: ["Weka gharama ya usafiri", "Set the transport price", "/admin/bei"],
  products: ["Orodhesha bidhaa za kunyunyizia", "List the products to spray", "/admin/dawa"],
  payment: ["Unganisha Snippe kwa malipo", "Connect Snippe for payments", "/admin/integrations"],
  sms: ["Unganisha SMS", "Connect SMS", "/admin/integrations"],
  ai: ["Weka ufunguo wa Mshauri (Anthropic)", "Add the advisor key (Anthropic)", "/admin/integrations"],
  team: ["Ongeza mtaalamu wa kilimo na rubani", "Add an agronomist and a pilot", "/admin/timu"],
  articles: ["Chapisha makala ya kwanza", "Publish the first article", "/jifunze"],
};
const SETUP_TOTAL = Object.keys(SETUP).length;

const Stat = ({ to, n, sw, en, icon, hot }: { to: string; n: number | string; sw: string; en: string; icon: JSX.Element; hot?: boolean }) => {
  const { L } = useL();
  return (
    <Link to={to} className={cn("flex min-h-[112px] flex-col justify-between rounded-[22px] p-4 [&_svg]:h-[22px] [&_svg]:w-[22px]", hot ? "bg-alert/10 text-alert" : "bg-card")}>
      <span className={cn("grid h-10 w-10 place-items-center rounded-full", hot ? "bg-alert/15" : "bg-inset text-brand")}>{icon}</span>
      <span><span className="block text-[30px] font-semibold leading-none tracking-tight tabular-nums">{n}</span><span className={cn("mt-1 block text-[13px]", hot ? "text-alert" : "text-muted-foreground")}>{L(sw, en)}</span></span>
    </Link>
  );
};

const AdminHome = () => {
  const { L, lang, day } = useL();
  const q = useWork();
  return (
    <>
      <Title action={<Link to="/mkulima" className="flex min-h-12 items-center gap-2 rounded-full bg-card px-4 text-[14px] font-bold text-brand"><Smartphone className="h-5 w-5" /> {L("Programu ya wakulima", "Farmer app")}</Link>}>{L("Muhtasari", "Overview")}</Title>
      <Load q={q}>
        {(w) => {
          const todo = [
            { n: w.orders, sw: "Oda za kuthibitisha", en: "Orders to confirm", to: "/admin/oda", icon: <ClipboardCheck /> },
            { n: w.cancelled, sw: "Oda zilizoghairiwa (siku 14)", en: "Orders cancelled (14 days)", to: "/admin/oda?tab=imeghairiwa", icon: <Ban /> },
            { n: w.fieldPayments, sw: "Malipo ya kuhakiki", en: "Payments to check", to: "/admin/malipo", icon: <CreditCard /> },
            { n: w.groups, sw: "Vikundi vya kufungua", en: "Groups to open", to: "/admin/kampeni", icon: <Users /> },
            { n: w.questions, sw: "Maswali ya kujibu", en: "Questions to answer", to: "/admin/consultations", icon: <HelpCircle /> },
            { n: w.reports, sw: "Ripoti za kuandaa", en: "Reports to prepare", to: "/admin/ripoti", icon: <ClipboardCheck /> },
          ].filter((x) => x.n > 0);
          const done = SETUP_TOTAL - w.setup.length;
          return (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat to="/admin/users" n={w.farmers} sw="Wakulima" en="Farmers" icon={<Users />} />
                <Stat to="/admin/oda" n={w.activeOrders} sw="Oda zinazoendelea" en="Active orders" icon={<ListOrdered />} />
                <Stat to="/admin/oda?tab=imepangwa" n={w.plannedAcres} sw="Ekari zilizopangwa" en="Acres planned" icon={<Sprout />} />
                <Stat to="/admin/oda?tab=imeghairiwa" n={w.cancelled} sw="Zilizoghairiwa (siku 14)" en="Cancelled (14 days)" icon={<Ban />} hot={w.cancelled > 0} />
              </div>

              <H2>{L("Kazi za leo", "Today's work")}</H2>
              <div className="flex flex-col gap-3">
                {todo.length === 0 && w.setup.length === 0 && <Card><p className="font-semibold">{L("Hakuna kazi inayosubiri.", "Nothing is waiting.")}</p></Card>}
                {todo.map((x) => <Row key={x.to} to={x.to} icon={x.icon} title={L(x.sw, x.en)} end={<Badge>{x.n}</Badge>} />)}
              </div>

              {w.setup.length > 0 && (
                <Card className="flex flex-col gap-3">
                  <div className="flex items-baseline justify-between gap-3"><h3 className="text-[17px] font-semibold">{L("Kamilisha mipangilio", "Finish setting up")}</h3><span className="text-[13px] font-semibold tabular-nums text-muted-foreground">{done}/{SETUP_TOTAL}</span></div>
                  <Bars total={SETUP_TOTAL} done={done} />
                  <div className="flex flex-col gap-2">{w.setup.map((k) => <Row key={k} to={SETUP[k][2]} title={L(SETUP[k][0], SETUP[k][1])} />)}</div>
                </Card>
              )}

              {w.next && (
                <>
                  <H2>{L("Safari inayofuata", "Next trip")}</H2>
                  <Card className="flex flex-col gap-1">
                    <h3 className="text-lg font-semibold">{weekday(w.next.day, lang)} {day(w.next.day)}</h3>
                    <Hint>{L(`Ekari ${w.next.acres}, mashamba ${w.next.stops.length}. Yote yamelipwa.`, `${w.next.acres} acres, ${w.next.stops.length} farms. All paid.`)}</Hint>
                    <ul className="mt-2 flex flex-col divide-y divide-border">
                      {w.next.stops.map((s) => <li key={s.pk}><Link className="flex min-h-12 items-center justify-between gap-3 py-2 text-[15px]" to={`/admin/oda/${s.pk}`}><span>{s.name}, {s.place}</span><span className="text-muted-foreground">{L(s.service, s.serviceEn || s.service)}, {s.acres}</span></Link></li>)}
                    </ul>
                  </Card>
                </>
              )}
            </>
          );
        }}
      </Load>
    </>
  );
};
export default AdminHome;
