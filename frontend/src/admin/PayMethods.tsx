import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUp, ChevronRight, ImagePlus, Landmark, Plus, Smartphone, X } from "lucide-react";
import { BrandMark } from "@/app/BrandMark";
import { Back, Button, Card, Choice, Field, Hint, Load, Note, fieldClass } from "@/app/kit";
import { Switch } from "@/components/ui/switch";
import { useL } from "@/lib/l";
import { warn } from "@/lib/warn";
import { adminApi, useAdminList, useAdminMutation, useAdminQuery } from "./lib";
import type { PayMethod } from "@/types";

type Row = PayMethod & { active: boolean; ready: boolean };
type Draft = Omit<Row, "id" | "ready"> & { id?: number };
const URL_ = "/admin/payment-methods/";
const EMPTY: Draft = { kind: "bank", name: "", logo: null, number: "", accountName: "", note: "", noteEn: "", active: true };

const Logo = ({ draft, preview, onPick, onClear }: { draft: Draft; preview: string; onPick: (f: File) => void; onClear: () => void }) => {
  const { L } = useL();
  const src = preview || draft.logo;
  return (
    <div className="flex items-center gap-4 rounded-[18px] bg-card p-3.5">
      <div className="relative shrink-0">
        {src || draft.name.trim() ? <BrandMark name={draft.name} kind={draft.kind} logo={src} size={76} /> : <span className="grid h-[76px] w-[76px] place-items-center rounded-xl bg-inset text-muted-foreground"><ImagePlus className="h-7 w-7" /></span>}
        {src && <button type="button" onClick={onClear} aria-label={L("Ondoa nembo", "Remove the logo")} className="absolute -right-3 -top-3 grid h-9 w-9 place-items-center rounded-full bg-ink text-white"><X className="h-4 w-4" /></button>}
      </div>
      <label className="flex min-h-12 flex-1 cursor-pointer flex-col justify-center">
        <span className="font-semibold text-brand">{src ? L("Badilisha nembo", "Change the logo") : L("Weka nembo", "Add the logo")}</span>
        <span className="text-[12.5px] text-muted-foreground">{L("PNG, JPG au WebP. Ya mraba inapendeza zaidi.", "PNG, JPG or WebP. A square one looks best.")}</span>
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ""; }} />
      </label>
    </div>
  );
};

const Edit = ({ start, onDone }: { start: Draft; onDone: () => void }) => {
  const { L } = useL();
  const [d, setD] = useState(start);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!file) return setPreview("");
    const u = window.URL.createObjectURL(file);
    setPreview(u);
    return () => window.URL.revokeObjectURL(u);
  }, [file]);
  const save = useAdminMutation(async (b: Draft) => {
    // The logo goes in the same request: a new method is never saved half.
    const fd = new FormData();
    for (const k of ["kind", "name", "number", "accountName", "note", "noteEn"] as const) fd.append(k, b[k].trim());
    fd.append("active", String(b.active));
    if (file) fd.append("logoFile", file);
    const saved = b.id ? await adminApi.patch<Row>(`${URL_}${b.id}/`, fd) : await adminApi.post<Row>(URL_, fd);
    return !file && start.logo && !b.logo ? adminApi.patch<Row>(`${URL_}${saved.id}/`, { logoFile: null }) : saved;
  }, L("Imehifadhiwa", "Saved"));
  const del = useAdminMutation((id: number) => adminApi.delete(`${URL_}${id}/`), L("Imefutwa", "Deleted"));
  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value });
  const bank = d.kind === "bank";
  const submit = () => {
    if (!d.name.trim()) return warn(L("Jina linakosekana", "The name is missing"), L("Andika jina ambalo mkulima ataliona.", "Type the name farmers will see."), "name");
    if (d.kind !== "mobile" && !d.number.trim()) return warn(L("Namba inakosekana", "The number is missing"), L("Andika namba ambayo mkulima atalipia.", "Type the number farmers will pay to."), "number");
    save.mutate(d, { onSuccess: onDone });
  };
  return (
    <>
      <Back to="/admin/njia-za-malipo" title={start.id ? start.name : L("Njia mpya ya malipo", "New payment method")} onClick={onDone} />
      {d.kind !== "mobile" && (
        <div role="radiogroup" aria-label={L("Aina", "Type")} className="grid gap-2 sm:grid-cols-2">
          <Choice on={bank} onClick={() => setD({ ...d, kind: "bank" })} icon={<Landmark className="h-6 w-6 text-brand" strokeWidth={1.7} />} title={L("Akaunti ya benki", "Bank account")} />
          <Choice on={d.kind === "lipa"} onClick={() => setD({ ...d, kind: "lipa" })} icon={<Smartphone className="h-6 w-6 text-brand" strokeWidth={1.7} />} title="Lipa Namba" />
        </div>
      )}
      <Logo draft={d} preview={preview} onPick={setFile} onClear={() => { setFile(null); setD({ ...d, logo: null }); }} />
      <Field name="name" label={L("Jina", "Name")} hint={L("Mkulima ataona jina hili.", "Farmers see this name.")}><input className={fieldClass} maxLength={60} value={d.name} onChange={set("name")} placeholder={bank ? "CRDB Bank" : "M-Pesa"} /></Field>
      {d.kind !== "mobile" && (
        <>
          <Field name="number" label={bank ? L("Namba ya akaunti", "Account number") : "Lipa Namba"}><input className={fieldClass} inputMode="numeric" autoComplete="off" maxLength={40} value={d.number} onChange={set("number")} /></Field>
          <Field label={L("Jina la akaunti", "Account name")} hint={L("Mkulima analilinganisha na jina analoona anapolipa.", "Farmers compare it with the name they see when paying.")}><input className={fieldClass} autoComplete="off" maxLength={120} value={d.accountName} onChange={set("accountName")} placeholder="Nyika Venture" /></Field>
          <Field label={L("Maelekezo (si lazima)", "Instructions (optional)")}><input className={fieldClass} maxLength={200} value={d.note} onChange={set("note")} placeholder={L("Mfano: Piga *150*00#, chagua Lipa kwa M-Pesa", "In Swahili")} /></Field>
          <Field label={L("Maelekezo kwa Kiingereza (si lazima)", "Instructions in English (optional)")}><input className={fieldClass} maxLength={200} value={d.noteEn} onChange={set("noteEn")} /></Field>
        </>
      )}
      <Button busy={save.isPending} onClick={submit}>{L("Hifadhi", "Save")}</Button>
      {start.id && d.kind !== "mobile" && <Button look="danger" busy={del.isPending} onClick={() => window.confirm(L("Futa njia hii ya malipo?", "Delete this payment method?")) && del.mutate(start.id!, { onSuccess: onDone })}>{L("Futa", "Delete")}</Button>}
    </>
  );
};

const CheckTime = () => {
  const { L } = useL();
  const q = useAdminQuery<{ paymentCheckMinutes: number }>("/admin/settings/");
  const [v, setV] = useState("");
  useEffect(() => { if (q.data) setV(String(q.data.paymentCheckMinutes)); }, [q.data]);
  const save = useAdminMutation((n: number) => adminApi.patch("/admin/settings/", { paymentCheckMinutes: n }), L("Imehifadhiwa", "Saved"));
  if (!q.data) return null;
  const changed = Number(v) > 0 && Number(v) !== q.data.paymentCheckMinutes;
  return (
    <Card className="flex items-end gap-2">
      <div className="min-w-0 flex-1"><Field label={L("Dakika za kuhakiki malipo", "Minutes to check a payment")}><input inputMode="numeric" className={fieldClass} value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, ""))} /></Field></div>
      <Button look="soft" disabled={!changed} busy={save.isPending} onClick={() => save.mutate(Number(v))}>{L("Hifadhi", "Save")}</Button>
    </Card>
  );
};

/** Every way to pay, in the order farmers see them. */
const PayMethods = () => {
  const { L } = useL();
  const q = useAdminList<Row>(URL_);
  const [edit, setEdit] = useState<Draft | null>(null);
  const show = useAdminMutation((m: Row) => adminApi.patch(`${URL_}${m.id}/`, { active: !m.active }));
  const move = useAdminMutation((ids: number[]) => adminApi.post(`${URL_}reorder/`, { ids }));
  if (edit) return <Edit start={edit} onDone={() => setEdit(null)} />;
  const KIND = { mobile: L("Ombi kwenye simu ya mkulima", "Request on the farmer's phone"), lipa: "Lipa Namba", bank: L("Benki", "Bank") };
  const up = (rows: Row[], i: number) => { const ids = rows.map((r) => r.id); [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; move.mutate(ids); };
  return (
    <>
      <Back to="/admin" title={L("Njia za malipo", "Payment methods")} />
      <Hint>{L("Wakulima wanaziona kwa mpangilio huu wanapolipia oda.", "Farmers see them in this order when they pay for an order.")}</Hint>
      <Button onClick={() => setEdit({ ...EMPTY })}><Plus className="h-5 w-5" /> {L("Ongeza njia ya malipo", "Add a payment method")}</Button>
      <Load q={q}>
        {(d) => (
          <div className="flex flex-col gap-3">
            {!d.results.some((m) => m.active && m.ready) && <Note tone="amber">{L("Hakuna njia inayofanya kazi. Wakulima wataombwa wakupigie.", "No method is working. Farmers will be asked to call you.")}</Note>}
            {d.results.map((m, i) => (
              <Card key={m.id} className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <button type="button" onClick={() => setEdit(m)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <BrandMark name={m.name} kind={m.kind} logo={m.logo} size={52} className={m.active ? "" : "opacity-50"} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-base font-semibold">{m.name}</span>
                      <span className="truncate text-[13px] text-muted-foreground">{KIND[m.kind]}{m.active ? "" : `. ${L("Imefichwa", "Hidden")}`}</span>
                      {m.number && <span className="truncate text-[15px] font-semibold tabular-nums">{m.number}</span>}
                      {m.accountName && <span className="truncate text-[13px] text-muted-foreground">{m.accountName}</span>}
                    </span>
                  </button>
                  {i > 0 && <button type="button" disabled={move.isPending} onClick={() => up(d.results, i)} aria-label={L(`Pandisha ${m.name}`, `Move ${m.name} up`)} className="press grid h-11 w-11 shrink-0 place-items-center rounded-full bg-inset disabled:opacity-50"><ArrowUp className="h-5 w-5" /></button>}
                  <Switch checked={m.active} disabled={show.isPending} onCheckedChange={() => show.mutate(m)} aria-label={L(`Onyesha ${m.name}`, `Show ${m.name}`)} />
                </div>
                {!m.ready && <Link to="/admin/integrations" className="flex min-h-11 items-center justify-between gap-2 rounded-2xl bg-amber-tint px-3.5 text-[13px] font-semibold text-amber-ink">{L("Haionekani bado: weka funguo za Snippe", "Not shown yet: add the Snippe keys")}<ChevronRight className="h-4 w-4 shrink-0" /></Link>}
              </Card>
            ))}
          </div>
        )}
      </Load>
      <CheckTime />
    </>
  );
};
export default PayMethods;
