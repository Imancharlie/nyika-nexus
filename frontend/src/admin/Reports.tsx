import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FileUp, Plus, X } from "lucide-react";
import { Back, Button, Chips, Field, Hint, Load, Note, Row, fieldClass } from "@/app/kit";
import { KINDS } from "@/app/reports";
import { ApiError, prettyPhone } from "@/lib/api";
import { useL } from "@/lib/l";
import { warn } from "@/lib/warn";
import { adminApi, useAdminList, useAdminMutation, useAdminQuery } from "./lib";
import type { FarmReport, ReportKind } from "@/types";

type Order = { pk: number; id: string; user: number; customer: { name: string; phone?: string }; farmLocation: string };
type Farmer = { id: number; fullName: string; phone: string };

const ROWS: Record<ReportKind, [string, string, string][]> = {
  soil: [["ph", "pH", "6.2"], ["n", "Nitrojeni (N)", "Kidogo / Nzuri / Juu"], ["p", "Fosforasi (P)", ""], ["k", "Potasiamu (K)", ""]],
  health: [], spray: [], map: [],
};

/** Send a finished report to a farmer. The same few questions for every type, plus the one or two that type needs. */
const Reports = () => {
  const { L, day } = useL();
  const [params] = useSearchParams();
  const orderPk = params.get("oda");
  const order = useAdminQuery<Order>(`/admin/service-requests/${orderPk}/`, !!orderPk);
  const list = useAdminList<FarmReport & { customer: { name: string } }>("/admin/reports/");
  const [adding, setAdding] = useState(!!orderPk);
  const [search, setSearch] = useState("");
  const [farmer, setFarmer] = useState<Farmer | null>(null);
  const found = useAdminList<Farmer>("/admin/users/", { search, is_staff: false });
  const [kind, setKind] = useState<ReportKind>("soil");
  const [title, setTitle] = useState("");
  const [short, setShort] = useState("");
  const [advice, setAdvice] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [image, setImage] = useState<File | null>(null);
  const [x, setX] = useState<Record<string, string>>({});
  const set = (k: string) => (e: { target: { value: string } }) => setX({ ...x, [k]: e.target.value });
  const o = order.data;
  const who = farmer ?? (o ? { id: o.user, fullName: o.customer.name, phone: o.customer.phone ?? "" } : null);
  const save = useAdminMutation((fd: FormData) => adminApi.post("/admin/reports/", fd), L("Ripoti imetumwa kwa mkulima", "Report sent to the farmer"));
  const picks = useMemo(() => (search.trim().length >= 2 ? (found.data?.results ?? []).slice(0, 6) : []), [search, found.data]);

  const reset = () => { setAdding(false); setTitle(""); setShort(""); setAdvice(""); setFile(null); setImage(null); setX({}); setFarmer(null); setSearch(""); };

  const send = () => {
    const missing = (t: string, en: string) => warn(L("Kuna kitu kimekosekana", "Something is missing"), L(t, en));
    if (!who) return missing("Chagua mkulima anayepokea ripoti hii.", "Choose the farmer who receives this report.");
    if (!title.trim()) return missing("Weka kichwa cha ripoti.", "Add a title for the report.");
    if (!short.trim()) return missing("Andika maelezo mafupi ya ripoti.", "Write a short description of the report.");
    if (!file && !(kind === "map" && image)) return missing("Weka faili la ripoti (PDF, Word, Excel au picha).", "Attach the report file (PDF, Word, Excel or image).");
    if (kind === "map" && !x.acres) return missing("Andika ekari halisi za shamba.", "Enter the true acres of the farm.");
    const results: { k: string; v: string; level?: string }[] = [];
    if (kind === "soil") ROWS.soil.forEach(([key, name]) => x[key]?.trim() && results.push({ k: name, v: x[key].trim(), level: key === "ph" ? "" : x[`${key}L`] || "" }));
    if (kind === "health") { if (x.problem?.trim()) results.push({ k: L("Tatizo", "Problem"), v: x.problem.trim() }); if (x.size) results.push({ k: L("Ukubwa", "How bad"), v: x.size }); }
    if (kind === "spray") { if (x.product?.trim()) results.push({ k: L("Bidhaa iliyotumika", "Product used"), v: x.product.trim() }); if (x.done) results.push({ k: L("Ekari zilizopuliziwa", "Acres sprayed"), v: x.done }); }
    if (kind === "map" && x.acres) results.push({ k: L("Ekari halisi", "True acres"), v: x.acres });
    const fd = new FormData();
    fd.append("kind", kind); fd.append("title", title.trim()); fd.append("meaning", short.trim()); fd.append("advice", advice.trim());
    fd.append("userId", String(who.id));
    if (o && o.user === who.id) fd.append("requestId", String(o.pk));
    if (kind === "map" && x.acres) fd.append("acres", x.acres);
    fd.append("results", JSON.stringify(results));
    if (file) fd.append("file", file);
    if (image) fd.append("image", image);
    save.mutate(fd, { onSuccess: reset, onError: (e) => warn(L("Ripoti haijatumwa", "Report not sent"), e instanceof ApiError ? e.message : L("Jaribu tena.", "Try again.")) });
  };

  return (
    <>
      <Back to="/admin" title={L("Ripoti za wakulima", "Farmer reports")} />
      {!adding && <Button onClick={() => setAdding(true)}><Plus className="h-5 w-5" /> {L("Ripoti mpya", "New report")}</Button>}
      {adding && (
        <div className="flex flex-col gap-4 rounded-[22px] bg-card p-4">
          <div className="flex flex-col gap-2">
            <h3 className="text-[15px] font-semibold">{L("Mkulima", "Farmer")}</h3>
            {who ? (
              <div className="flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-inset px-4">
                <span className="min-w-0"><span className="block truncate font-semibold">{who.fullName}</span>{who.phone && <span className="text-[12.5px] text-muted-foreground">{prettyPhone(who.phone)}</span>}</span>
                {!(o && !farmer) && <button type="button" aria-label={L("Ondoa", "Remove")} onClick={() => setFarmer(null)} className="grid h-11 w-11 place-items-center text-muted-foreground"><X className="h-5 w-5" /></button>}
              </div>
            ) : (
              <>
                <input className={fieldClass} value={search} onChange={(e) => setSearch(e.target.value)} placeholder={L("Tafuta kwa jina au simu", "Search by name or phone")} aria-label={L("Mkulima", "Farmer")} />
                {picks.map((u) => <Row key={u.id} onClick={() => { setFarmer(u); setSearch(""); }} title={u.fullName} sub={prettyPhone(u.phone)} />)}
                {search.trim().length >= 2 && !found.isFetching && picks.length === 0 && <Hint>{L("Hakuna mkulima aliyepatikana.", "No farmer found.")}</Hint>}
              </>
            )}
          </div>

          <Chips label={L("Aina ya ripoti", "Category")} value={kind} onChange={(k: ReportKind) => { setKind(k); setX({}); }} options={(Object.keys(KINDS) as ReportKind[]).map((k) => ({ v: k, label: L(KINDS[k][0], KINDS[k][1]) }))} />

          <Field label={L("Kichwa", "Title")}><input className={fieldClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === "soil" ? L("Mfano: Udongo wa shamba la bondeni", "e.g. Soil of the valley farm") : kind === "health" ? L("Mfano: Afya ya mahindi, wiki ya 6", "e.g. Maize health, week 6") : kind === "spray" ? L("Mfano: Kunyunyizia dawa ya viwavi", "e.g. Armyworm spraying") : L("Mfano: Ramani ya shamba la mjini", "e.g. Map of the town farm")} /></Field>

          {kind === "soil" && (
            <div className="grid grid-cols-2 gap-3">
              {ROWS.soil.map(([key, name]) => (
                <Field key={key} label={name}>
                  <div className={key === "ph" ? "" : "grid grid-cols-[minmax(0,1fr)_5.5rem] gap-2"}>
                    <input inputMode="decimal" className={`${fieldClass} min-w-0`} value={x[key] ?? ""} onChange={set(key)} placeholder={key === "ph" ? "6.2" : L("Kiasi", "Amount")} />
                    {key !== "ph" && <select aria-label={L("Kiwango", "Level")} className={`${fieldClass} min-w-0 px-2`} value={x[`${key}L`] ?? ""} onChange={set(`${key}L`)}><option value="">-</option><option value="low">{L("Chini", "Low")}</option><option value="good">{L("Nzuri", "Good")}</option><option value="high">{L("Juu", "High")}</option></select>}
                  </div>
                </Field>
              ))}
            </div>
          )}
          {kind === "health" && (
            <>
              <Field label={L("Tatizo lililoonekana", "Problem found")}><input className={fieldClass} value={x.problem ?? ""} onChange={set("problem")} placeholder={L("Mfano: Viwavi jeshi kwenye mahindi", "e.g. Armyworm on maize")} /></Field>
              <Chips label={L("Ukubwa wa tatizo", "How bad")} value={x.size ?? ""} onChange={(v: string) => setX({ ...x, size: x.size === v ? "" : v })} options={[{ v: L("Kidogo", "Small"), label: L("Kidogo", "Small") }, { v: L("Wastani", "Medium"), label: L("Wastani", "Medium") }, { v: L("Kubwa", "Big"), label: L("Kubwa", "Big") }]} />
            </>
          )}
          {kind === "spray" && (
            <div className="grid grid-cols-2 gap-3">
              <Field label={L("Bidhaa iliyotumika", "Product used")}><input className={fieldClass} value={x.product ?? ""} onChange={set("product")} /></Field>
              <Field label={L("Ekari zilizopuliziwa", "Acres sprayed")}><input inputMode="decimal" className={fieldClass} value={x.done ?? ""} onChange={set("done")} /></Field>
            </div>
          )}
          {kind === "map" && (
            <>
              <Field label={L("Ekari halisi", "True acres")}><input inputMode="decimal" className={fieldClass} value={x.acres ?? ""} onChange={set("acres")} /></Field>
              <Field label={L("Picha ya ramani", "Map picture")} hint={L("Inaonekana kwenye Shamba Langu.", "Shown in My Farm.")}><input type="file" accept="image/*" onChange={(e) => setImage(e.target.files?.[0] ?? null)} className="min-h-11 text-sm" /></Field>
            </>
          )}

          <Field label={L("Maelezo mafupi", "Short description")}><textarea rows={2} maxLength={300} className={`${fieldClass} py-3`} value={short} onChange={(e) => setShort(e.target.value)} placeholder={L("Ripoti hii inasema nini kwa ufupi?", "What does this report say, in short?")} /></Field>

          <label className="flex min-h-[64px] cursor-pointer items-center gap-3 rounded-[18px] border-2 border-dashed border-input px-4">
            <FileUp className="h-6 w-6 shrink-0 text-brand" />
            <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{file ? file.name : L("Weka faili la ripoti", "Attach the report file")}</span><span className="text-[12.5px] text-muted-foreground">{L("PDF, Word, Excel au picha, hadi MB 25.", "PDF, Word, Excel or image, up to 25 MB.")}</span></span>
            <input type="file" accept=".pdf,.docx,.xlsx,.csv,.jpg,.jpeg,.png" className="sr-only" onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />
          </label>

          <Field label={L("Nini cha kufanya", "What to do next")} hint={L("Maelezo ya ziada kwa mkulima. Si lazima.", "Extra advice for the farmer. Optional.")}><textarea rows={3} className={`${fieldClass} py-3`} value={advice} onChange={(e) => setAdvice(e.target.value)} /></Field>

          <div className="flex gap-2">
            <Button look="soft" className="flex-1" onClick={reset}>{L("Futa", "Cancel")}</Button>
            <Button className="flex-[2]" busy={save.isPending} onClick={send}>{L("Tuma kwa mkulima", "Send to the farmer")}</Button>
          </div>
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
