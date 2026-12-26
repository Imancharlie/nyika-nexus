import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Back, Button, Card, Chips, Face, Field, Hint, Load, Note, fieldClass } from "@/app/kit";
import { useL } from "@/lib/l";
import { adminApi, useAdminList, useAdminMutation, useAdminQuery } from "./lib";
import type { SiteNumbers, Testimonial } from "@/types";

type Draft = Pick<Testimonial, "name" | "about" | "text" | "textEn" | "consent" | "status"> & { id?: number; photo?: string | null; file?: File | null };
const EMPTY: Draft = { name: "", about: "", text: "", textEn: "", consent: false, status: "new", file: null };

const Numbers = () => {
  const { L } = useL();
  const go = useNavigate();
  const q = useAdminQuery<{ site: SiteNumbers | null }>("/admin/settings/");
  const [f, setF] = useState<SiteNumbers | null>(null);
  useEffect(() => { if (q.data) setF({ customers: null, acres: null, regions: null, hours: "", hoursEn: "", ...q.data.site }); }, [q.data]);
  const save = useAdminMutation((site: SiteNumbers) => adminApi.patch("/admin/settings/", { site }), L("Imehifadhiwa", "Saved"));
  if (!f) return <Load q={q}>{() => null}</Load>;
  const num = (k: "customers" | "acres" | "regions", label: string) => (
    <Field label={label}><input inputMode="numeric" className={fieldClass} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: Number(e.target.value.replace(/\D/g, "")) || null })} /></Field>
  );
  return (
    <Card className="flex flex-col gap-3">
      <div><h2 className="text-[17px] font-semibold">{L("Takwimu na ofisi", "Numbers and office")}</h2><Hint>{L("Tupu = haionekani kwenye tovuti.", "Empty = not shown on the website.")}</Hint></div>
      <div className="grid gap-3 sm:grid-cols-3">{num("customers", L("Wateja", "Customers"))}{num("acres", L("Ekari", "Acres"))}{num("regions", L("Mikoa", "Regions"))}</div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={L("Saa za ofisi (Kiswahili)", "Office hours (Swahili)")}><input className={fieldClass} value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} /></Field>
        <Field label={L("Saa za ofisi (English)", "Office hours (English)")}><input className={fieldClass} value={f.hoursEn} onChange={(e) => setF({ ...f, hoursEn: e.target.value })} /></Field>
      </div>
      <Button small busy={save.isPending} onClick={() => save.mutate(f, { onSuccess: () => go("/admin") })}>{L("Hifadhi", "Save")}</Button>
    </Card>
  );
};

/** What visitors see before they log in: numbers, office hours and what customers say. */
const Website = () => {
  const { L, lang } = useL();
  const q = useAdminList<Testimonial>("/admin/testimonials/");
  const [edit, setEdit] = useState<Draft | null>(null);
  const save = useAdminMutation(({ id, file, photo: _photo, ...d }: Draft) => {
    const fd = new FormData();
    (["name", "about", "text", "textEn", "consent", "status"] as const).forEach((k) => fd.append(k, String(d[k])));
    if (file) fd.append("photoFile", file);
    return id ? adminApi.patch(`/admin/testimonials/${id}/`, fd) : adminApi.post("/admin/testimonials/", fd);
  }, L("Imehifadhiwa", "Saved"));
  const del = useAdminMutation((id: number) => adminApi.delete(`/admin/testimonials/${id}/`), L("Imefutwa", "Deleted"));
  const STATE = { new: L("Mpya", "New"), published: L("Kwenye tovuti", "On the website"), hidden: L("Imefichwa", "Hidden") };

  if (edit) {
    const set = (k: keyof Draft) => (e: { target: { value: string } }) => setEdit({ ...edit, [k]: e.target.value });
    return (
      <>
        <Back to="/admin/tovuti" title={edit.id ? edit.name : L("Shuhuda mpya", "New testimonial")} onClick={() => setEdit(null)} />
        <Field label={L("Jina la mteja", "Customer name")}><input className={fieldClass} value={edit.name} onChange={set("name")} maxLength={80} /></Field>
        <Field label={L("Zao na mahali", "Crop and place")}><input className={fieldClass} value={edit.about} onChange={set("about")} maxLength={120} /></Field>
        <Field label={L("Maneno yake", "Their words")}><textarea rows={4} maxLength={600} className={`${fieldClass} py-3`} value={edit.text} onChange={set("text")} /></Field>
        <Field label={L("Tafsiri ya English", "English translation")}><textarea rows={3} maxLength={600} className={`${fieldClass} py-3`} value={edit.textEn} onChange={set("textEn")} /></Field>
        <Field label={L("Picha", "Photo")}><input type="file" accept="image/*" className="text-sm" onChange={(e) => setEdit({ ...edit, file: e.target.files?.[0] ?? null })} /></Field>
        <label className="flex min-h-11 items-center gap-3 text-[15px]"><input type="checkbox" checked={edit.consent} onChange={(e) => setEdit({ ...edit, consent: e.target.checked })} className="h-5 w-5 accent-[rgb(var(--brand))]" /> {L("Mteja amekubali kuonyeshwa", "The customer agreed to be shown")}</label>
        <Chips label={L("Hali", "State")} value={edit.status} onChange={(v: Draft["status"]) => setEdit({ ...edit, status: v })} options={(Object.keys(STATE) as Draft["status"][]).map((v) => ({ v, label: STATE[v] }))} />
        <Button busy={save.isPending} disabled={!edit.name.trim() || !edit.text.trim()} onClick={() => save.mutate(edit, { onSuccess: () => setEdit(null) })}>{L("Hifadhi", "Save")}</Button>
        {edit.id && <Button look="danger" onClick={() => window.confirm(L("Futa shuhuda hii?", "Delete this testimonial?")) && del.mutate(edit.id!, { onSuccess: () => setEdit(null) })}>{L("Futa", "Delete")}</Button>}
      </>
    );
  }
  return (
    <>
      <Back to="/admin" title={L("Tovuti na shuhuda", "Website and testimonials")} />
      <Numbers />
      <div className="mt-2 flex items-center justify-between gap-3"><h2 className="text-[17px] font-semibold">{L("Wateja wanasema", "What customers say")}</h2><Button small onClick={() => setEdit({ ...EMPTY })}><Plus className="h-5 w-5" /> {L("Ongeza", "Add")}</Button></div>
      <Load q={q}>
        {(d) => d.results.length === 0 ? <Note>{L("Bado hakuna. Wakulima huombwa maoni kazi ikikamilika.", "None yet. Farmers are asked for feedback when work is finished.")}</Note> : (
          <div className="grid gap-3 lg:grid-cols-2">
            {d.results.map((t) => (
              <button key={t.id} type="button" onClick={() => setEdit({ ...EMPTY, ...t })} className="flex flex-col gap-3 rounded-[18px] bg-card p-4 text-left">
                <span className="flex w-full items-center gap-3"><Face src={t.photo ?? undefined} name={t.name} className="bg-inset" /><span className="min-w-0 flex-1"><span className="block font-semibold">{t.name}</span><span className="block text-[13px] text-muted-foreground">{t.about}</span></span>
                  <span className={`text-[13px] font-bold ${t.status === "published" ? "text-brand" : "text-amber"}`}>{STATE[t.status]}</span></span>
                <span className="text-[15px] leading-relaxed">{lang === "en" && t.textEn ? t.textEn : t.text}</span>
                {!t.consent && <Hint>{L("Hajakubali kuonyeshwa.", "Has not agreed to be shown.")}</Hint>}
              </button>
            ))}
          </div>
        )}
      </Load>
    </>
  );
};
export default Website;
