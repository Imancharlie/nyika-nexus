import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { prettyPhone } from "@/lib/api";
import { acreText, clock, num, useL, weekday } from "@/lib/l";
import { formatTZS } from "@/lib/utils";
import { Back, Button, ButtonAway, Card, Chips, Field, Hint, Lines, Load, Note, Row, fieldClass } from "@/app/kit";
import { useOrderState } from "@/app/orders";
import { PersonLink } from "./PersonLink";
import { RouteMap } from "./RouteMap";
import { adminApi, useAdminList, useAdminMutation, useAdminQuery } from "./lib";
import type { ServiceRequest } from "@/types";

type AdminOrder = ServiceRequest & { customer: { id: number; name: string; phone: string }; adminNotes: string; pilotName: string; sameDay: { code: string; acres: number; place: string }[] };

const TABS = [["inasubiri", "Za kuthibitisha", "To confirm"], ["imethibitishwa", "Zinasubiri malipo", "Awaiting payment"], ["imepangwa", "Zimelipwa", "Paid"], ["inachakatwa", "Ripoti", "Reports"], ["imekamilika", "Zimekamilika", "Done"], ["imeghairiwa", "Zimeghairiwa", "Cancelled"]] as const;

export const FieldOrders = () => {
  const { lang, L, day } = useL();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<string>(TABS.some(([v]) => v === params.get("tab")) ? params.get("tab")! : "inasubiri");
  const q = useAdminList<AdminOrder>("/admin/service-requests/", { status: tab });
  const state = useOrderState();
  const cancelLine = (o: AdminOrder) => `${o.cancelledBy === "team" ? L("Tuliighairi", "We cancelled it") : L("Mkulima ameighairi", "Cancelled by the farmer")}${o.cancelReason ? `: ${o.cancelReason}` : ""}`;
  return (
    <>
      <Back to="/admin" title={L("Oda", "Orders")} />
      <Chips label={L("Hali", "Status")} wrap={false} value={tab} onChange={setTab} options={TABS.map(([v, sw, en]) => ({ v, label: L(sw, en) }))} />
      <Load q={q}>
        {(d) => d.results.length === 0 ? <Note>{L("Hakuna kitu hapa sasa.", "Nothing here now.")}</Note> : (
          <div className="flex flex-col gap-3">
            {d.results.map((o) => (
              <Row key={o.pk} to={`/admin/oda/${o.pk}`} title={`${o.customer.name}, ${o.farmLocation}`} sub={`${L(o.packageName, o.packageNameEn)}, ${acreText(o.acres, lang)}. ${o.status === "imeghairiwa" ? cancelLine(o) : state(o).text}`} end={<span className="text-[13px] font-semibold">{day(o.preferredDate)}</span>} />
            ))}
          </div>
        )}
      </Load>
    </>
  );
};

const fmt = (iso: string) => new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

export const FieldOrder = () => {
  const { pk } = useParams();
  const go = useNavigate();
  const { L, lang, day } = useL();
  const q = useAdminQuery<AdminOrder>(`/admin/service-requests/${pk}/`);
  const act = useAdminMutation((p: { path: string; body?: unknown }) => adminApi.post(`/admin/service-requests/${pk}/${p.path}/`, p.body), L("Imehifadhiwa", "Saved"));
  const o = q.data;
  const [f, setF] = useState({ date: "", time: "", work: "", product: "", transport: "", extra: "", reason: "", name: "" });
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (o) setF({ date: o.preferredDate, time: o.startTime ?? "07:00", work: String(o.workCost ?? ""), product: String(o.productCost ?? ""), transport: String(o.transportCost ?? ""), extra: String(o.extraCost || ""), reason: o.extraReason, name: o.productName });
  }, [o?.pk, o?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = [f.work, f.product, f.transport, f.extra].reduce((a, v) => a + (Number(v) || 0), 0);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const open = o && o.status === "inasubiri";

  const send = () => {
    setError("");
    act.mutate({ path: "quote", body: { preferredDate: f.date, startTime: f.time || null, workCost: Number(f.work) || 0, productCost: Number(f.product) || 0, transportCost: Number(f.transport) || 0, extraCost: Number(f.extra) || 0, extraReason: f.reason, productName: f.name } }, {
      onSuccess: () => { toast.success(L("Bei imetumwa kwa mkulima.", "Price sent to the farmer.")); go("/admin/oda?tab=imethibitishwa", { replace: true }); },
      onError: (e) => setError((e as Error).message),
    });
  };
  return (
    <>
      <Back to="/admin/oda" title={o?.id ?? ""} />
      <Load q={q}>
        {(o) => (
          <>
            <Card className="flex flex-col gap-3">
              <div><h2 className="text-xl font-semibold"><PersonLink id={o.customer.id}>{o.customer.name}</PersonLink>, {o.farmLocation}</h2><Hint>{o.id}, {L(o.packageName, o.packageNameEn)}</Hint></div>
              <Lines rows={[
                { k: L("Ekari", "Acres"), v: num(o.acres) }, { k: L("Zao", "Crop"), v: o.cropType || "-" },
                { k: L("Bidhaa", "Product"), v: o.needsAdvice ? L("Mtaalamu achague", "Expert to choose") : o.productName || "-" },
                { k: L("Anayeleta bidhaa", "Brings product"), v: o.bring === "agrimika" ? "Agrimika" : o.bring === "have" ? L("Mkulima anayo", "Farmer has it") : L("Atanunua", "Will buy") },
                { k: L("Siku aliyoomba", "Day asked"), v: `${weekday(o.preferredDate, lang)} ${day(o.preferredDate)}` },
                { k: L("Safari", "Trip"), v: o.group ? `${o.group.place}, ${num(o.group.acres)}/${o.group.goalAcres}` : L("Peke yake", "Own visit") },
                ...(o.campaignId ? [{ k: L("Kampeni", "Campaign"), v: o.campaignId }] : []),
                ...(o.notes ? [{ k: L("Ujumbe", "Note"), v: o.notes }] : []),
                ...(o.otherDay ? [{ k: L("Siku nyingine", "Other day"), v: o.otherDay }] : []),
              ]} />
              <div className="flex gap-2">
                <ButtonAway small look="soft" href={`tel:${o.customer.phone}`}>{prettyPhone(o.customer.phone)}</ButtonAway>
              </div>
              {o.lat != null && o.lng != null && <RouteMap lat={o.lat} lng={o.lng} place={o.farmLocation} />}
            </Card>

            {o.status === "imeghairiwa" && (
              <Note tone="alert">
                {o.cancelledBy === "team" ? L("Tuliighairi oda hii.", "We cancelled this order.") : L("Mkulima ameighairi oda hii.", "The farmer cancelled this order.")}
                {o.cancelledAt ? ` ${day(o.cancelledAt)}.` : ""} {o.cancelReason ? `${L("Sababu", "Reason")}: ${o.cancelReason}` : L("Hakutoa sababu.", "No reason given.")}
                {o.paidAt && ` ${L("Ilikuwa imeshalipwa. Panga kurudisha pesa.", "It was already paid. Arrange a refund.")}`}
              </Note>
            )}
            {o.sameDay.length > 0 && <Note tone="amber">{L("Siku hiyo kuna kazi nyingine", "Other work that day")}: {o.sameDay.map((s) => `${s.code} (${s.acres})`).join(", ")}</Note>}

            {o.status === "imethibitishwa" && (
              <Card className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[17px] font-semibold">{L("Bei imetumwa", "Price sent")}</h3>
                  <span className={`rounded-full px-3 py-1 text-[12.5px] font-semibold ${o.quoteSeenAt ? "bg-brand-tint text-brand-deep" : "bg-amber-100 text-amber-900"}`}>{o.quoteSeenAt ? L("Mkulima ameiona", "Seen by the farmer") : L("Bado hajaiona", "Not seen yet")}</span>
                </div>
                <Lines rows={[
                  { k: L("Siku", "Day"), v: `${weekday(o.preferredDate, lang)} ${day(o.preferredDate)}${o.startTime ? `, ${clock(o.startTime, lang)}` : ""}` },
                  { k: L("Droni na rubani", "Drone and pilot"), v: formatTZS(o.workCost ?? 0) },
                  { k: L("Bidhaa", "Product"), v: formatTZS(o.productCost ?? 0) },
                  { k: L("Usafiri", "Transport"), v: formatTZS(o.transportCost ?? 0) },
                  ...(o.extraCost ? [{ k: `${L("Ziada", "Extra")}${o.extraReason ? `: ${o.extraReason}` : ""}`, v: formatTZS(o.extraCost) }] : []),
                  { k: L("Jumla", "Total"), v: formatTZS(o.price ?? 0) },
                ]} />
                <Hint>{o.quotedAt ? `${L("Ilitumwa", "Sent")} ${fmt(o.quotedAt)}. ` : ""}{o.quoteSeenAt ? `${L("Ilionwa", "Seen")} ${fmt(o.quoteSeenAt)}. ` : ""}{L("Inasubiri mkulima alipe au aghairi. Haiwezi kubadilishwa wala kutumwa tena.", "Waiting for the farmer to pay or cancel. It cannot be changed or sent again.")}</Hint>
              </Card>
            )}

            {open && (
              <Card className="flex flex-col gap-3">
                <h3 className="text-[17px] font-semibold">{L("Bei kwa mkulima", "Price for the farmer")}</h3>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={L("Siku", "Day")}><input type="date" className={fieldClass} value={f.date} onChange={set("date")} /></Field>
                  <Field label={L("Saa", "Time")}><input type="time" className={fieldClass} value={f.time} onChange={set("time")} /></Field>
                  <Field label={L("Droni na rubani", "Drone and pilot")}><input inputMode="numeric" className={fieldClass} value={f.work} onChange={set("work")} /></Field>
                  <Field label={L("Bidhaa", "Product")}><input inputMode="numeric" className={fieldClass} value={f.product} onChange={set("product")} /></Field>
                  <Field label={L("Usafiri", "Transport")}><input inputMode="numeric" className={fieldClass} value={f.transport} onChange={set("transport")} /></Field>
                  <Field label={L("Gharama ya ziada", "Extra cost")}><input inputMode="numeric" className={fieldClass} value={f.extra} onChange={set("extra")} /></Field>
                </div>
                {Number(f.extra) > 0 && <Field label={L("Kwa nini? Mkulima ataiona", "Why? The farmer will see it")}><input className={fieldClass} value={f.reason} onChange={set("reason")} /></Field>}
                {o.needsAdvice && <Field label={L("Bidhaa uliyochagua", "Product you chose")}><input className={fieldClass} value={f.name} onChange={set("name")} /></Field>}
                <div className="flex items-baseline justify-between border-t border-border pt-3"><span className="font-semibold">{L("Jumla", "Total")}</span><span className="text-2xl font-bold tabular-nums">{formatTZS(total)}</span></div>
                {error && <Note tone="alert">{error}</Note>}
                <Button busy={act.isPending || act.isSuccess} disabled={act.isPending || act.isSuccess} onClick={send}>{L("Thibitisha na utume bei", "Confirm and send price")}</Button>
                <Field label={L("Pendekeza siku nyingine", "Suggest another day")}><input className={fieldClass} value={text} onChange={(e) => setText(e.target.value)} placeholder={L("Mfano: Jumanne 29 Desemba", "e.g. Tuesday 29 December")} /></Field>
                <div className="flex gap-2">
                  <Button look="soft" small className="flex-1" disabled={!text} onClick={() => act.mutate({ path: "suggest-day", body: { text } })}>{L("Tuma pendekezo", "Send suggestion")}</Button>
                  <Button look="danger" small className="flex-1" onClick={() => { const reason = window.prompt(L("Sababu (mkulima ataiona)", "Reason (the farmer sees it)")); if (reason !== null) act.mutate({ path: "decline", body: { reason } }); }}>{L("Kataa", "Decline")}</Button>
                </div>
              </Card>
            )}

            {o.status === "imepangwa" && (
              <Card className="flex flex-col gap-2">
                <p className="font-semibold">{L("Imelipwa. Kazi ni", "Paid. Work is on")} {day(o.preferredDate)}{o.startTime ? `, ${clock(o.startTime, lang)}` : ""}</p>
                <Button busy={act.isPending} onClick={() => act.mutate({ path: "visited", body: {} })}>{L("Kazi ya shambani imekamilika", "Field work is done")}</Button>
              </Card>
            )}
            {["imepangwa", "inachakatwa"].includes(o.status) && <Row to={`/admin/ripoti?oda=${o.pk}`} title={L("Weka ripoti", "Add the report")} />}
          </>
        )}
      </Load>
    </>
  );
};
