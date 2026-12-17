import { Link } from "react-router-dom";
import { ClipboardCheck, CreditCard, HelpCircle, Users } from "lucide-react";
import { useL, weekday } from "@/lib/l";
import { Badge, Card, H2, Hint, Load, Round, Row, Title } from "@/app/kit";
import { useAdminQuery } from "./lib";

export type Work = {
  orders: number; payments: number; fieldPayments: number; groups: number; questions: number; reports: number; tickets: number; shopOrders: number;
  next: { day: string; acres: number; stops: { pk: number; name: string; place: string; service: string; serviceEn: string; acres: number }[] } | null;
  setup: string[];
};

export const useWork = () => useAdminQuery<Work>("/admin/work/");

const SETUP: Record<string, [string, string, string]> = {
  prices: ["Weka bei za huduma", "Set service prices", "/admin/bei"],
  transport: ["Weka gharama ya usafiri", "Set the transport price", "/admin/bei"],
  products: ["Orodhesha bidhaa za kunyunyizia", "List products to spray", "/admin/dawa"],
  payment: ["Unganisha Snippe kwa malipo", "Connect Snippe for payments", "/admin/integrations"],
  sms: ["Unganisha SMS", "Connect SMS", "/admin/integrations"],
  ai: ["Washa Mshauri", "Switch on the advisor", "/admin/integrations"],
};

const AdminHome = () => {
  const { L, lang, day } = useL();
  const q = useWork();
  return (
    <>
      <Title>{L("Kazi za leo", "Today's work")}</Title>
      <Load q={q}>
        {(w) => {
          const todo = [
            { n: w.orders, sw: "Oda za kuthibitisha", en: "Orders to confirm", to: "/admin/oda", icon: <ClipboardCheck /> },
            { n: w.fieldPayments, sw: "Malipo ya kuhakiki", en: "Payments to check", to: "/admin/malipo", icon: <CreditCard /> },
            { n: w.groups, sw: "Vikundi vya kufungua", en: "Groups to open", to: "/admin/kampeni", icon: <Users /> },
            { n: w.questions, sw: "Maswali ya kujibu", en: "Questions to answer", to: "/admin/consultations", icon: <HelpCircle /> },
            { n: w.reports, sw: "Ripoti za kuandaa", en: "Reports to prepare", to: "/admin/ripoti", icon: <ClipboardCheck /> },
          ].filter((x) => x.n > 0);
          return (
            <>
              {todo.length === 0 ? <Card><p className="font-semibold">{L("Hakuna kazi inayosubiri.", "Nothing is waiting.")}</p></Card> :
                <div className="flex flex-col gap-3">{todo.map((x) => <Row key={x.to} to={x.to} icon={x.icon} title={L(x.sw, x.en)} end={<Badge>{x.n}</Badge>} />)}</div>}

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

              {w.setup.length > 0 && (
                <>
                  <H2>{L("Kamilisha mipangilio", "Finish setting up")}</H2>
                  <div className="flex flex-col gap-3">{w.setup.map((k) => <Row key={k} to={SETUP[k][2]} title={L(SETUP[k][0], SETUP[k][1])} />)}</div>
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
