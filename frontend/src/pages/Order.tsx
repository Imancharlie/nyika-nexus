import { useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { toast } from "sonner";
import { useFieldOrder, useOrderSteps } from "@/hooks/useField";
import { useConfig } from "@/hooks/useField";
import { ApiError } from "@/lib/api";
import { clock, isoDay, useL, num, weekday } from "@/lib/l";
import { formatTZS } from "@/lib/utils";
import { Back, Button, ButtonAway, Card, Field, Hint, Lines, Load, Note, Row, Steps, fieldClass } from "@/app/kit";
import { PayPanel } from "@/app/PayPanel";
import { useOrderState } from "@/app/orders";
import { ReportRow } from "@/app/reports";
import type { ServiceRequest } from "@/types";

const WHY = [["Bei ni kubwa", "Price is high"], ["Nimepata njia nyingine", "Found another way"], ["Nimebadili mawazo", "Changed my mind"], ["Siku haifai", "The day does not suit"]];

/** A finished order: how did it go? With permission, the team may put it on the website. */
const Story = ({ pk }: { pk: number }) => {
  const { L } = useL();
  const { story } = useOrderSteps();
  const [text, setText] = useState("");
  const [consent, setConsent] = useState(false);
  const send = () => story.mutate({ pk, text, consent }, {
    onSuccess: () => toast.success(L("Asante kwa maoni yako.", "Thank you for your feedback.")),
    onError: (e) => toast.error(e instanceof ApiError ? e.message : L("Haikutumwa", "Not sent")),
  });
  return (
    <Card className="flex flex-col gap-3">
      <Field label={L("Kazi ilikuwaje?", "How did it go?")}><textarea rows={3} maxLength={600} className={`${fieldClass} py-3`} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <label className="flex min-h-11 items-center gap-3 text-[13px] leading-snug text-muted-foreground">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="h-5 w-5 shrink-0 accent-[rgb(var(--brand))]" />
        {L("Mnaweza kuonyesha maoni na jina langu kwenye tovuti.", "You may show my words and name on the website.")}
      </label>
      <Button small look="soft" disabled={text.trim().length < 5} busy={story.isPending} onClick={send}>{L("Tuma maoni", "Send feedback")}</Button>
    </Card>
  );
};

const Order = () => {
  const { pk } = useParams();
  const { L, lang, day } = useL();
  const { state } = useLocation();
  const q = useFieldOrder(pk);
  const steps = useOrderSteps();
  const { data: config } = useConfig();
  const [cancel, setCancel] = useState(false);
  const [why, setWhy] = useState("");
  const [later, setLater] = useState(false);
  const [other, setOther] = useState("");
  const status = useOrderState();

  const hold = (iso: string) => {
    const d = new Date(iso);
    return `${weekday(isoDay(d), lang)} ${clock(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`, lang)}`;
  };
  const refresh = () => void q.refetch();
  const dayLine = (o: ServiceRequest) => `${weekday(o.preferredDate, lang)} ${day(o.preferredDate)}${o.startTime ? `, ${clock(o.startTime, lang)}` : ""}`;

  return (
    <>
      <Back to="/oda" title={q.data ? `${q.data.id}` : ""} />
      <Load q={q}>
        {(o) => {
          const s = status(o);
          const stages = [
            { label: L("Ombi limetumwa", "Request sent"), when: day(o.createdAt), done: true },
            { label: L("Tunathibitisha siku na bei", "We confirm day and price"), when: o.quotedAt ? day(o.quotedAt) : "", done: !!o.quotedAt },
            { label: L("Unalipa", "You pay"), when: o.paidAt ? day(o.paidAt) : "", done: !!o.paidAt },
            { label: L("Droni inakuja", "The drone visits"), when: o.visitedAt ? day(o.visitedAt) : dayLine(o), done: !!o.visitedAt },
            { label: o.kind === "soil" ? L("Majibu ya maabara", "Lab results") : L("Ripoti yako", "Your report"), when: o.reportDue && !o.reports.length ? day(o.reportDue) : "", done: o.reports.length > 0 },
          ];
          const nowIdx = stages.findIndex((x) => !x.done);
          return (
            <>
              {o.status === "inasubiri" && state && (state as { fresh?: boolean }).fresh && <Note tone="good">{L("Tumepokea ombi lako. Tutakujibu hapa na kwa SMS.", "We got your request. We answer here and by SMS.")}</Note>}
              <Card className="flex flex-col gap-1">
                <h2 className="text-xl font-semibold tracking-tight">{L(o.packageName, o.packageNameEn)}</h2>
                <Hint>{o.farmName || o.farmLocation}, {L(`ekari ${num(o.acres)}`, `${num(o.acres)} acres`)}{o.productName ? `, ${o.productName}` : ""}</Hint>
                <p className={`mt-2 text-[15px] font-bold ${s.amber ? "text-amber" : "text-brand"}`}>{s.text}</p>
              </Card>

              {o.status === "inasubiri" && o.otherDay && <Note tone="amber">{L("Tulipendekeza", "We suggest")}: {o.otherDay}</Note>}
              {o.status === "imeghairiwa" && o.cancelReason && <Hint>{o.cancelReason}</Hint>}

              {o.status === "imethibitishwa" && (
                <>
                  <Card className="flex flex-col gap-3">
                    <div>
                      <h2 className="text-[19px] font-semibold">{L("Tunaweza kuja", "We can come")}</h2>
                      <p className="mt-0.5 text-[15px]">{dayLine(o)}</p>
                    </div>
                    <Lines rows={[
                      { k: L("Droni na rubani", "Drone and pilot"), v: formatTZS(o.workCost ?? 0) },
                      ...(o.productCost ? [{ k: L("Bidhaa", "Product"), v: formatTZS(o.productCost) }] : []),
                      { k: L("Usafiri", "Transport"), v: o.transportCost ? formatTZS(o.transportCost) : L("Bure", "Free") },
                      ...(o.extraCost ? [{ k: L("Imeongezwa na timu", "Added by our team"), s: o.extraReason, v: formatTZS(o.extraCost) }] : []),
                    ]} />
                    <div className="flex items-baseline justify-between border-t border-border pt-3">
                      <span className="font-semibold">{L("Jumla", "Total")}</span><span className="text-2xl font-bold tabular-nums">{formatTZS(o.price)}</span>
                    </div>
                    {o.holdUntil && !o.expired && <Hint>{L(`Tunakuwekea hadi ${hold(o.holdUntil)}. Kughairi ni bure.`, `Held until ${hold(o.holdUntil)}. Free to cancel.`)}</Hint>}
                  </Card>
                  {o.expired ? <Note tone="amber">{L("Muda wa bei hii umeisha. Omba siku nyingine, tutakutumia bei mpya.", "This price has expired. Ask for another day and we send a new price.")}</Note> : <PayPanel order={o} onPaid={refresh} />}
                  {!o.payment || o.payment.status !== "inasubiri" ? (
                    <div className="flex flex-col gap-2">
                      {!later ? <Button look="text" onClick={() => setLater(true)}>{L("Ungependa siku nyingine?", "Want another day?")}</Button> : (
                        <Card className="flex flex-col gap-3">
                          <Field label={L("Siku gani inakufaa?", "Which day suits you?")}><input className={fieldClass} value={other} onChange={(e) => setOther(e.target.value)} placeholder={L("Mfano: wiki ijayo, Jumatano", "e.g. next week, Wednesday")} /></Field>
                          <Button small busy={steps.otherDay.isPending} onClick={() => steps.otherDay.mutate({ pk: o.pk, day: other }, { onSuccess: () => { toast.success(L("Tumepokea.", "Received.")); setLater(false); } })}>{L("Tuma", "Send")}</Button>
                        </Card>
                      )}
                      <Button look="danger" onClick={() => setCancel(true)}>{L("Ghairi oda", "Cancel order")}</Button>
                    </div>
                  ) : null}
                </>
              )}

              {cancel && (
                <Card className="flex flex-col gap-3">
                  <h2 className="text-[17px] font-semibold">{L("Ughairi oda hii?", "Cancel this order?")}</h2>
                  <Hint>{L("Hujalipa chochote. Kwa nini? (si lazima)", "You have paid nothing. Why? (optional)")}</Hint>
                  <div className="flex flex-wrap gap-2">
                    {WHY.map(([sw, en]) => <button key={sw} type="button" aria-pressed={why === sw} onClick={() => setWhy(why === sw ? "" : sw)} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${why === sw ? "bg-ink text-white" : "bg-inset"}`}>{L(sw, en)}</button>)}
                  </div>
                  <Button look="danger" busy={steps.cancel.isPending} onClick={() => steps.cancel.mutate({ pk: o.pk, reason: why }, { onSuccess: () => setCancel(false), onError: (e) => toast.error(e instanceof ApiError ? e.message : "") })}>{L("Ghairi oda", "Cancel order")}</Button>
                  <Button look="text" onClick={() => setCancel(false)}>{L("Endelea na oda", "Keep the order")}</Button>
                </Card>
              )}

              {o.status === "inasubiri" && <Button look="danger" onClick={() => setCancel(true)}>{L("Ghairi oda", "Cancel order")}</Button>}

              {o.status === "imepangwa" && <Note>{L("Kabla hatujafika: watu na mifugo wasiingie shambani hadi rubani aseme ni salama. Andaa maji safi.", "Before we come: keep people and animals off the field until the pilot says it is safe. Have clean water ready.")}</Note>}

              {o.reports.length > 0 && <><h2 className="mt-1 text-[17px] font-semibold">{L("Ripoti", "Reports")}</h2>{o.reports.map((r) => <ReportRow key={r.id} r={r} />)}</>}

              {o.status !== "imeghairiwa" && (
                <Card><Steps items={stages.map((x, i) => ({ ...x, now: i === nowIdx }))} /></Card>
              )}

              {o.status === "imekamilika" && !o.hasStory && <Story pk={o.pk} />}
              {o.status === "imekamilika" && <Row to="/huduma" title={L("Agiza tena", "Order again")} />}
              {config?.supportPhone && <ButtonAway look="white" small href={`https://wa.me/${config.supportPhone.replace(/\D/g, "")}?text=${encodeURIComponent(o.id)}`}>{L("Uliza timu yetu", "Ask our team")}</ButtonAway>}
            </>
          );
        }}
      </Load>
    </>
  );
};

export default Order;
