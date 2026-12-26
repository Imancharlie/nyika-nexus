import { useEffect, useState } from "react";
import { ImagePlus, Plus, X } from "lucide-react";
import { Back, Button, Chips, Field, Hint, Load, Note, fieldClass } from "@/app/kit";
import { ProductPhoto } from "@/app/ProductCard";
import ImagePreview from "@/components/ImagePreview";
import { warn } from "@/lib/warn";
import { CROPS, pick, useL } from "@/lib/l";
import { formatTZS } from "@/lib/utils";
import { adminApi, useAdminList, useAdminMutation } from "./lib";
import type { SprayProduct } from "@/types";

const EMPTY = { name: "", use: "pest", treats: "", treatsEn: "", crops: [] as string[], price: 0, registration: "", waitDays: null as number | null, active: true, image: null as string | null };

const ProductImage = ({ current, onPick, onClear }: { current?: string | null; onPick: (f: File) => void; onClear: () => void }) => {
  const { L } = useL();
  return (
    <div className="flex items-center gap-3 rounded-[18px] bg-card p-2.5">
      {current ? <div className="relative shrink-0"><ImagePreview src={current} alt="" className="h-[92px] w-[92px] rounded-[13px] object-cover" /><button type="button" onClick={onClear} aria-label={L("Ondoa picha", "Remove picture")} className="absolute -right-2 -top-2 grid h-8 w-8 place-items-center rounded-full bg-ink text-white"><X className="h-4 w-4" /></button></div>
        : <span className="grid h-[92px] w-[92px] shrink-0 place-items-center rounded-[13px] bg-inset text-muted-foreground"><ImagePlus className="h-7 w-7" /></span>}
      <label className="flex min-h-12 flex-1 cursor-pointer flex-col justify-center">
        <span className="font-semibold text-brand">{current ? L("Badilisha picha", "Change the picture") : L("Weka picha ya bidhaa", "Add a product picture")}</span>
        <span className="text-[12.5px] text-muted-foreground">{L("Chupa au mfuko, wazi. Mkulima anaweza kuikuza.", "The bottle or bag, clearly. Farmers can enlarge it.")}</span>
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ""; }} />
      </label>
    </div>
  );
};

const Products = () => {
  const { L, lang } = useL();
  const q = useAdminList<SprayProduct>("/admin/spray-products/");
  const [edit, setEdit] = useState<(typeof EMPTY & { id?: number }) | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!file) return setPreview("");
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  // The picture goes up on its own, after the details are saved.
  const save = useAdminMutation(async (b: typeof EMPTY & { id?: number }) => {
    const { image, ...rest } = b;
    const body = file || image ? rest : { ...rest, imageFile: null }; // the picture was removed, or there never was one
    const saved = b.id ? await adminApi.patch<SprayProduct>(`/admin/spray-products/${b.id}/`, body) : await adminApi.post<SprayProduct>("/admin/spray-products/", body);
    if (file) { const fd = new FormData(); fd.append("imageFile", file); await adminApi.patch(`/admin/spray-products/${saved.id}/`, fd); }
    return saved;
  }, L("Imehifadhiwa", "Saved"));
  const del = useAdminMutation((id: number) => adminApi.delete(`/admin/spray-products/${id}/`), L("Imefutwa", "Deleted"));
  if (edit) {
    const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setEdit({ ...edit, [k]: e.target.value });
    return (
      <>
        <Back to="/admin/dawa" title={edit.id ? edit.name : L("Bidhaa mpya", "New product")} onClick={() => { setEdit(null); setFile(null); }} />
        <ProductImage current={preview || edit.image} onPick={setFile} onClear={() => { setFile(null); setEdit({ ...edit, image: null }); }} />
        <Field name="name" label={L("Jina kwenye chupa", "Name on the bottle")}><input className={fieldClass} value={edit.name} onChange={set("name")} /></Field>
        <Chips label={L("Matumizi", "Use")} value={edit.use} onChange={(v: string) => setEdit({ ...edit, use: v })} options={[{ v: "pest", label: L("Wadudu na magonjwa", "Pests and disease") }, { v: "feed", label: L("Mbolea", "Fertiliser") }]} />
        <Field label={L("Inatibu nini (Kiswahili)", "Treats (Swahili)")}><input className={fieldClass} value={edit.treats} onChange={set("treats")} /></Field>
        <Field label={L("Inatibu nini (English)", "Treats (English)")}><input className={fieldClass} value={edit.treatsEn} onChange={set("treatsEn")} /></Field>
        <h3 className="text-[15px] font-semibold">{L("Mazao", "Crops")}</h3>
        <Chips label={L("Mazao", "Crops")} value={edit.crops} onChange={(v: string) => setEdit({ ...edit, crops: edit.crops.includes(v) ? edit.crops.filter((c) => c !== v) : [...edit.crops, v] })} options={CROPS.map((c) => ({ v: c.v, label: pick(CROPS, c.v, lang) }))} />
        <Field label={L("Bei kwa ekari (TZS)", "Price per acre (TZS)")}><input inputMode="numeric" className={fieldClass} value={edit.price || ""} onChange={(e) => setEdit({ ...edit, price: Number(e.target.value.replace(/\D/g, "")) })} /></Field>
        <Field label={L("Namba ya usajili (TPHPA)", "Registration number (TPHPA)")}><input className={fieldClass} value={edit.registration} onChange={set("registration")} /></Field>
        <Field label={L("Siku kabla ya kuvuna", "Days before harvest")}><input inputMode="numeric" className={fieldClass} value={edit.waitDays ?? ""} onChange={(e) => setEdit({ ...edit, waitDays: e.target.value ? Number(e.target.value) : null })} /></Field>
        <Chips label={L("Hali", "State")} value={edit.active ? "on" : "off"} onChange={(v: string) => setEdit({ ...edit, active: v === "on" })} options={[{ v: "on", label: L("Inaonekana", "Shown") }, { v: "off", label: L("Imefichwa", "Hidden") }]} />
        <Button busy={save.isPending} onClick={() => edit.name.trim() ? save.mutate(edit, { onSuccess: () => { setEdit(null); setFile(null); } }) : warn(L("Jina linakosekana", "The name is missing"), L("Andika jina la bidhaa kama lilivyo kwenye chupa.", "Type the product name as it is on the bottle."), "name")}>{L("Hifadhi", "Save")}</Button>
        {edit.id && <Button look="danger" onClick={() => window.confirm(L("Futa bidhaa hii?", "Delete this product?")) && del.mutate(edit.id!, { onSuccess: () => setEdit(null) })}>{L("Futa", "Delete")}</Button>}
        <Hint>{L("Mtaalamu wa kilimo akague kabla ya kuweka.", "An agronomist should check before it is listed.")}</Hint>
      </>
    );
  }
  return (
    <>
      <Back to="/admin" title={L("Bidhaa za kunyunyizia", "Spray products")} />
      <Button onClick={() => { setFile(null); setEdit({ ...EMPTY }); }}><Plus className="h-5 w-5" /> {L("Ongeza bidhaa", "Add product")}</Button>
      <Load q={q}>
        {(d) => d.results.length === 0 ? <Note>{L("Bado hakuna bidhaa. Mshauri hapendekezi chochote hadi uorodheshe.", "No products yet. The advisor suggests nothing until you list some.")}</Note> : (
          <div className="flex flex-col gap-3">
            {d.results.map((p) => (
              <div key={p.id} className="flex gap-3 rounded-[18px] bg-card p-2.5">
                <ProductPhoto src={p.image} name={p.name} />
                {!p.image && <button type="button" onClick={() => { setFile(null); setEdit({ ...EMPTY, ...p }); }} aria-label={L("Weka picha", "Add a picture")} className="grid h-[92px] w-[92px] shrink-0 place-items-center rounded-[13px] bg-inset text-muted-foreground"><ImagePlus className="h-7 w-7" /></button>}
                <button type="button" onClick={() => { setFile(null); setEdit({ ...EMPTY, ...p }); }} className="flex min-w-0 flex-1 flex-col justify-center gap-1 text-left">
                  <span className="text-base font-semibold leading-snug">{p.name}</span>
                  <span className="text-[13px] text-muted-foreground">{p.treats}{p.active ? "" : `. ${L("Imefichwa", "Hidden")}`}</span>
                  {p.price ? <span className="text-[13px] font-semibold">{formatTZS(p.price)} <span className="font-normal text-muted-foreground">{L("kwa ekari", "per acre")}</span></span> : null}
                </button>
              </div>
            ))}
          </div>
        )}
      </Load>
    </>
  );
};
export default Products;
