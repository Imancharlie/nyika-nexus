import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { Bars, Round } from "./kit";
import { ServiceIcon } from "./icons";
import { num, useL } from "@/lib/l";
import { cn, formatTZS } from "@/lib/utils";
import type { ServiceRequest } from "@/types";

/** What the farmer should know about an order right now. */
export const useOrderState = () => {
  const { L, day } = useL();
  return (o: ServiceRequest): { text: string; end: string; step: number; amber: boolean } => {
    const d = day(o.preferredDate);
    if (o.status === "imeghairiwa") return { text: L("Imeghairiwa", "Cancelled"), end: "", step: 0, amber: false };
    if (o.status === "imekamilika") return { text: L("Imekamilika", "Done"), end: day(o.visitedAt ?? o.preferredDate), step: 5, amber: false };
    if (o.status === "inachakatwa")
      return { text: o.kind === "soil" ? L("Iko maabara", "At the lab") : L("Tunaandaa ripoti", "Report in progress"), end: o.reportDue ? L(`Ripoti ${day(o.reportDue)}`, `Report ${day(o.reportDue)}`) : "", step: 4, amber: false };
    if (o.status === "imepangwa") return { text: L("Imelipwa. Tunakuja", "Paid. We are coming"), end: d, step: 3, amber: false };
    if (o.status === "imethibitishwa") {
      if (o.payment?.status === "inasubiri") return { text: L("Tunahakiki malipo", "Checking payment"), end: formatTZS(o.price), step: 2, amber: false };
      if (o.expired) return { text: L("Muda wa bei umeisha", "Price has expired"), end: "", step: 2, amber: true };
      return { text: L("Thibitisha na ulipe", "Confirm and pay"), end: formatTZS(o.price), step: 2, amber: true };
    }
    if (o.group) return { text: L(`Ekari ${num(o.group.acres)} kati ya ${o.group.goalAcres}`, `${num(o.group.acres)} of ${o.group.goalAcres} acres`), end: d, step: 1, amber: false };
    return { text: L("Tunaangalia siku na bei", "Checking day and price"), end: d, step: 1, amber: false };
  };
};

export const OrderCard = ({ o }: { o: ServiceRequest }) => {
  const { L } = useL();
  const s = useOrderState()(o);
  return (
    <Link to={`/oda/${o.pk}`} className="flex flex-col gap-3 rounded-[18px] bg-card p-4">
      <span className="flex items-center gap-3">
        <Round tone={s.amber ? "amber" : "brand"}><ServiceIcon kind={o.kind} use={o.kind === "spray" ? (o.packageId === "mbolea" ? "feed" : "pest") : ""} /></Round>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-base font-semibold">{L(o.packageName, o.packageNameEn)}</span>
          <span className="truncate text-[12.5px] text-muted-foreground">{o.farmName || o.farmLocation || o.location}, {L(`ekari ${num(o.acres)}`, `${num(o.acres)} acres`)}</span>
        </span>
        <ChevronRight className="h-[18px] w-[18px] shrink-0 text-muted-foreground" />
      </span>
      {!["imekamilika", "imeghairiwa"].includes(o.status) && <Bars total={5} done={s.step} tone={s.amber ? "amber" : "brand"} />}
      <span className="flex justify-between gap-3 text-sm">
        <span className={cn("font-bold", s.amber ? "text-amber" : o.status === "imeghairiwa" ? "text-muted-foreground" : "text-brand")}>{s.text}</span>
        <span className="text-right text-muted-foreground">{s.end}</span>
      </span>
    </Link>
  );
};
