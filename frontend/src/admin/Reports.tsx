import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Trash2 } from "lucide-react";
import { Back, Button, Chips, Field, Hint, Load, Note, Row, fieldClass } from "@/app/kit";
import { KINDS } from "@/app/reports";
import { useL } from "@/lib/l";
import { adminApi, useAdminList, useAdminMutation, useAdminQuery } from "./lib";
import type { FarmReport, ReportKind } from "@/types";

type Order = { pk: number; id: string; kind: string; acres: number; farmId: number | null; user: number; customer: { name: string }; farmLocation: string };
type Row_ = { k: string; v: string; level: string };

/** Upload a finished report to a farmer's My Farm. */
const Reports = () => {
  const { L, day } = useL();
  const [params] = useSearchParams();
  const orderPk = params.get("oda");
  const order = useAdminQuery<Order>(`/admin/service-requests/${orderPk}/`, !!orderPk);
  const list = useAdminList<FarmReport & { customer: { name: string } }>("/admin/reports/");
  const [adding, setAdding] = useState(!!orderPk);
  const [kind, setKind] = useState<ReportKind>("soil");
  const [title, setTitle] = useState("");
  const [meaning, setMeaning] = useState("");
  const [acres, setAcres] = useState("");
  const [rows, setRows] = useState<Row_[]>([{ k: "", v: "", level: "" }]);
  const [file, setFile] = useState<File | null>(null);
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState("");
  const o = order.data;
  const save = useAdminMutation((fd: FormData) => adminApi.post("/admin/reports/", fd), L("Ripoti imetumwa kwa mkulima", "Report sent to the farmer"));
  const send = () => {
    setError("");
    if (!o) return setError(L("Fungua ripoti kutoka kwenye oda.", "Open this from an order."));
    if (!title.trim()) return setError(L("Weka kichwa.", "Add a title."));
    const fd = new FormData();
    fd.append("kind", kind); fd.append("title", title); fd.append("meaning", meaning);
    fd.append("requestId", String(o.pk)); // the server takes the farmer and farm from the order
    if (kind === "map" && acres) fd.append("acres", acres);
    fd.append("results", JSON.stringify(rows.filter((r) => r.k && r.v)));
    if (file) fd.append("file", file);
    if (image) fd.append("image", image);
    save.mutate(fd, { onSuccess: () => { setAdding(false); setTitle(""); setFile(null); setImage(null); } });
  };
  return (
    <>
      <Back to="/admin" title={L("Ripoti za wakulima", "Farmer reports")} />
      {!adding && <Button onClick={() => setAdding(true)}><Plus className="h-5 w-5" /> {L("Ripoti mpya", "New report")}</Button>}
      {adding && (
        <div className="flex flex-col gap-3 rounded-[18px] bg-card p-4">
          {o ? <p className="font-semibold">{o.customer.name}, {o.farmLocation} <span className="text-muted-foreground">({o.id})</span></p> : <Note>{L("Fungua oda kisha bonyeza Weka ripoti.", "Open an order, then tap Add the report.")}</Note>}
          <Chips label={L("Aina", "Type")} value={kind} onChange={setKind} options={(Object.keys(KINDS) as ReportKind[]).map((k) => ({ v: k, label: L(KINDS[k][0], KINDS[k][1]) }))} />
          <Field label={L("Kichwa", "Title")}><input className={fieldClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={L("Mfano: Udongo wa shamba la bondeni", "e.g. Soil of the valley farm")} /></Field>
          <h3 className="text-[15px] font-semibold">{L("Majibu", "Results")}</h3>
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_5.5rem_2.75rem] gap-2">
              <input aria-label={L("Jina", "Name")} className={`${fieldClass} min-w-0 flex-1`} placeholder="pH" value={r.k} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, k: e.target.value } : x)))} />
              <input aria-label={L("Thamani", "Value")} className={`${fieldClass} min-w-0 flex-1`} placeholder="6.2" value={r.v} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, v: e.target.value } : x)))} />
              <select aria-label={L("Kiwango", "Level")} className={`${fieldClass} px-2`} value={r.level} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, level: e.target.value } : x)))}>
                <option value="">-</option><option value="low">{L("Chini", "Low")}</option><option value="good">{L("Nzuri", "Good")}</option><option value="high">{L("Juu", "High")}</option>
              </select>
              <button type="button" aria-label={L("Ondoa", "Remove")} className="grid h-12 w-11 place-items-center text-muted-foreground" onClick={() => setRows(rows.length > 1 ? rows.filter((_, j) => j !== i) : rows)}><Trash2 className="h-5 w-5" /></button>
            </div>
          ))}
          <Button look="soft" small className="self-start" onClick={() => setRows([...rows, { k: "", v: "", level: "" }])}>{L("Ongeza mstari", "Add a row")}</Button>
          <Field label={L("Maana yake kwa mkulima", "What it means for the farmer")}><textarea rows={3} className={`${fieldClass} py-3`} value={meaning} onChange={(e) => setMeaning(e.target.value)} /></Field>
          {kind === "map" && <Field label={L("Ekari halisi", "True acres")}><input inputMode="decimal" className={fieldClass} value={acres} onChange={(e) => setAcres(e.target.value)} /></Field>}
          <Field label={L("Faili (PDF, Word, Excel, picha)", "File (PDF, Word, Excel, image)")} hint={L("Hadi MB 25. Mkulima peke yake na timu ndio wanaiona.", "Up to 25 MB. Only the farmer and the team see it.")}><input type="file" accept=".pdf,.docx,.xlsx,.csv,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="min-h-11 text-sm" /></Field>
          {kind === "map" && <Field label={L("Picha ya ramani", "Map picture")}><input type="file" accept="image/*" onChange={(e) => setImage(e.target.files?.[0] ?? null)} className="min-h-11 text-sm" /></Field>}
          {error && <Note tone="alert">{error}</Note>}
          <Button busy={save.isPending} onClick={send}>{L("Tuma kwa mkulima", "Send to the farmer")}</Button>
          <Hint>{L("Mkulima anapata SMS na arifa.", "The farmer gets an SMS and a notification.")}</Hint>
        </div>
      )}
      <Load q={list}>
        {(d) => d.results.length === 0 ? <Note>{L("Bado hakuna ripoti.", "No reports yet.")}</Note> : <div className="flex flex-col gap-3">{d.results.map((r) => <Row key={r.id} title={r.title} sub={`${r.customer.name}, ${day(r.createdAt)}`} />)}</div>}
      </Load>
    </>
  );
};
export default Reports;
