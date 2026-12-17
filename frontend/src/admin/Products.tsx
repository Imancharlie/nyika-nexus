import { useState } from "react";
import { Plus } from "lucide-react";
import { Back, Button, Chips, Field, Hint, Load, Note, Row, fieldClass } from "@/app/kit";
import { CROPS, pick, useL } from "@/lib/l";
import { formatTZS } from "@/lib/utils";
import { adminApi, useAdminList, useAdminMutation } from "./lib";
import type { SprayProduct } from "@/types";

const EMPTY = { name: "", use: "pest", treats: "", treatsEn: "", crops: [] as string[], price: 0, registration: "", waitDays: null as number | null, active: true };

const Products = () => {
  const { L, lang } = useL();
  const q = useAdminList<SprayProduct>("/admin/spray-products/");
  const [edit, setEdit] = useState<(typeof EMPTY & { id?: number }) | null>(null);
  const save = useAdminMutation((b: typeof EMPTY & { id?: number }) => b.id ? adminApi.patch(`/admin/spray-products/${b.id}/`, b) : adminApi.post("/admin/spray-products/", b), L("Imehifadhiwa", "Saved"));
  const del = useAdminMutation((id: number) => adminApi.delete(`/admin/spray-products/${id}/`), L("Imefutwa", "Deleted"));
  if (edit) {
    const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setEdit({ ...edit, [k]: e.target.value });
    return (
      <>
        <Back to="/admin/dawa" title={edit.id ? edit.name : L("Bidhaa mpya", "New product")} onClick={() => setEdit(null)} />
        <Field label={L("Jina kwenye chupa", "Name on the bottle")}><input className={fieldClass} value={edit.name} onChange={set("name")} /></Field>
        <Chips label={L("Matumizi", "Use")} value={edit.use} onChange={(v: string) => setEdit({ ...edit, use: v })} options={[{ v: "pest", label: L("Wadudu na magonjwa", "Pests and disease") }, { v: "feed", label: L("Mbolea", "Fertiliser") }]} />
        <Field label={L("Inatibu nini (Kiswahili)", "Treats (Swahili)")}><input className={fieldClass} value={edit.treats} onChange={set("treats")} /></Field>
        <Field label={L("Inatibu nini (English)", "Treats (English)")}><input className={fieldClass} value={edit.treatsEn} onChange={set("treatsEn")} /></Field>
        <h3 className="text-[15px] font-semibold">{L("Mazao", "Crops")}</h3>
        <Chips label={L("Mazao", "Crops")} value={edit.crops} onChange={(v: string) => setEdit({ ...edit, crops: edit.crops.includes(v) ? edit.crops.filter((c) => c !== v) : [...edit.crops, v] })} options={CROPS.map((c) => ({ v: c.v, label: pick(CROPS, c.v, lang) }))} />
        <Field label={L("Bei kwa ekari (TZS)", "Price per acre (TZS)")}><input inputMode="numeric" className={fieldClass} value={edit.price || ""} onChange={(e) => setEdit({ ...edit, price: Number(e.target.value.replace(/\D/g, "")) })} /></Field>
        <Field label={L("Namba ya usajili (TPHPA)", "Registration number (TPHPA)")}><input className={fieldClass} value={edit.registration} onChange={set("registration")} /></Field>
        <Field label={L("Siku kabla ya kuvuna", "Days before harvest")}><input inputMode="numeric" className={fieldClass} value={edit.waitDays ?? ""} onChange={(e) => setEdit({ ...edit, waitDays: e.target.value ? Number(e.target.value) : null })} /></Field>
        <Chips label={L("Hali", "State")} value={edit.active ? "on" : "off"} onChange={(v: string) => setEdit({ ...edit, active: v === "on" })} options={[{ v: "on", label: L("Inaonekana", "Shown") }, { v: "off", label: L("Imefichwa", "Hidden") }]} />
        <Button busy={save.isPending} disabled={!edit.name.trim()} onClick={() => save.mutate(edit, { onSuccess: () => setEdit(null) })}>{L("Hifadhi", "Save")}</Button>
        {edit.id && <Button look="danger" onClick={() => window.confirm(L("Futa bidhaa hii?", "Delete this product?")) && del.mutate(edit.id!, { onSuccess: () => setEdit(null) })}>{L("Futa", "Delete")}</Button>}
        <Hint>{L("Mtaalamu wa kilimo akague kabla ya kuweka.", "An agronomist should check before it is listed.")}</Hint>
      </>
    );
  }
  return (
    <>
      <Back to="/admin" title={L("Bidhaa za kunyunyizia", "Spray products")} />
      <Button onClick={() => setEdit({ ...EMPTY })}><Plus className="h-5 w-5" /> {L("Ongeza bidhaa", "Add product")}</Button>
      <Load q={q}>
        {(d) => d.results.length === 0 ? <Note>{L("Bado hakuna bidhaa. Mshauri hapendekezi chochote hadi uorodheshe.", "No products yet. The advisor suggests nothing until you list some.")}</Note> : (
          <div className="flex flex-col gap-3">{d.results.map((p) => <Row key={p.id} onClick={() => setEdit({ ...EMPTY, ...p })} title={p.name} sub={`${p.treats}${p.active ? "" : `. ${L("Imefichwa", "Hidden")}`}`} end={p.price ? formatTZS(p.price) : undefined} />)}</div>
        )}
      </Load>
    </>
  );
};
export default Products;
