import { useState } from "react";
import { Megaphone, Plus } from "lucide-react";
import { toast } from "sonner";
import { Back, Badge, Button, Card, Chips, Field, Hint, Lines, Load, Note, fieldClass } from "@/app/kit";
import { dateRange, useL } from "@/lib/l";
import { adminApi, useAdminList, useAdminMutation } from "./lib";
import type { Campaign, TripGroup } from "@/types";

const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
type Draft = Partial<Campaign> & { id?: string; isNew?: boolean };
type Group = TripGroup & { people: { pk: number; code: string; name: string; phone: string; acres: number }[]; campaign: string | null };

const Campaigns = () => {
  const { L, lang, day } = useL();
  const camps = useAdminList<Campaign>("/admin/campaigns/");
  const groups = useAdminList<Group>("/admin/trip-groups/");
  const [edit, setEdit] = useState<Draft | null>(null);
  const save = useAdminMutation((b: Draft) => b.isNew ? adminApi.post("/admin/campaigns/", { ...b, id: slug(b.name ?? "") }) : adminApi.patch(`/admin/campaigns/${b.id}/`, b), L("Imehifadhiwa", "Saved"));
  const announce = useAdminMutation((id: string) => adminApi.post<{ sent: number; smsReady: boolean }>(`/admin/campaigns/${id}/announce/`, {}));
  const act = useAdminMutation((p: { id: number; what: "open" | "close" }) => adminApi.post(`/admin/trip-groups/${p.id}/${p.what}/`, {}), L("Imekamilika", "Done"));

  if (edit) {
    const set = (k: keyof Campaign) => (e: { target: { value: string } }) => setEdit({ ...edit, [k]: e.target.value });
    const num = (k: "pricePerAcre" | "goalAcres" | "radiusKm") => (e: { target: { value: string } }) => setEdit({ ...edit, [k]: e.target.value ? Number(e.target.value) : null } as Draft);
    return (
      <>
        <Back to="/admin/kampeni" title={edit.isNew ? L("Kampeni mpya", "New campaign") : edit.name ?? ""} onClick={() => setEdit(null)} />
        <Field label={L("Jina la eneo", "Place name")}><input className={fieldClass} value={edit.name ?? ""} onChange={set("name")} placeholder="Kilosa" /></Field>
        <Field label={L("Mkoa", "Region")}><input className={fieldClass} value={edit.region ?? ""} onChange={set("region")} placeholder="Morogoro" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={L("Kuanzia", "From")}><input type="date" className={fieldClass} value={edit.startsOn ?? ""} onChange={set("startsOn")} /></Field>
          <Field label={L("Hadi", "To")}><input type="date" className={fieldClass} value={edit.endsOn ?? ""} onChange={set("endsOn")} /></Field>
        </div>
        <Field label={L("Maeneo yaliyofunikwa", "Places covered")}><input className={fieldClass} value={edit.places ?? ""} onChange={set("places")} /></Field>
        <Field label={L("Mazao makuu", "Main crops")}><input className={fieldClass} value={edit.crops ?? ""} onChange={set("crops")} /></Field>
        <Field label={L("Mstari mfupi (Kiswahili)", "Short line (Swahili)")}><input className={fieldClass} value={edit.line ?? ""} onChange={set("line")} /></Field>
        <Field label={L("Mstari mfupi (English)", "Short line (English)")}><input className={fieldClass} value={edit.lineEn ?? ""} onChange={set("lineEn")} /></Field>
        <Field label={L("Kwa nini sasa (Kiswahili)", "Why now (Swahili)")}><textarea rows={3} className={`${fieldClass} py-3`} value={edit.why ?? ""} onChange={set("why")} /></Field>
        <Field label={L("Kwa nini sasa (English)", "Why now (English)")}><textarea rows={3} className={`${fieldClass} py-3`} value={edit.whyEn ?? ""} onChange={set("whyEn")} /></Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label={L("Bei/ekari", "Price/acre")}><input inputMode="numeric" className={fieldClass} value={edit.pricePerAcre ?? ""} onChange={num("pricePerAcre")} /></Field>
          <Field label={L("Lengo (ekari)", "Goal (acres)")}><input inputMode="numeric" className={fieldClass} value={edit.goalAcres ?? 20} onChange={num("goalAcres")} /></Field>
          <Field label={L("Kilomita", "Radius km")}><input inputMode="numeric" className={fieldClass} value={edit.radiusKm ?? 40} onChange={num("radiusKm")} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Latitude"><input inputMode="decimal" className={fieldClass} value={edit.lat ?? ""} onChange={(e) => setEdit({ ...edit, lat: e.target.value ? Number(e.target.value) : null } as Draft)} /></Field>
          <Field label="Longitude"><input inputMode="decimal" className={fieldClass} value={edit.lng ?? ""} onChange={(e) => setEdit({ ...edit, lng: e.target.value ? Number(e.target.value) : null } as Draft)} /></Field>
        </div>
        <Chips label={L("Usafiri", "Transport")} value={edit.freeTransport === false ? "paid" : "free"} onChange={(v: string) => setEdit({ ...edit, freeTransport: v === "free" })} options={[{ v: "free", label: L("Bure siku hizi", "Free on these days") }, { v: "paid", label: L("Unalipiwa", "Charged") }]} />
        <Chips label={L("Hali", "State")} value={edit.live ? "on" : "off"} onChange={(v: string) => setEdit({ ...edit, live: v === "on" })} options={[{ v: "on", label: L("Wakulima wanaona", "Farmers see it") }, { v: "off", label: L("Imefichwa", "Hidden") }]} />
        <Button busy={save.isPending} disabled={!edit.name || !edit.startsOn || !edit.endsOn} onClick={() => save.mutate(edit, { onSuccess: () => setEdit(null) })}>{L("Hifadhi", "Save")}</Button>
      </>
    );
  }
  return (
    <>
      <Back to="/admin" title={L("Kampeni na vikundi", "Campaigns and groups")} />
      <Button onClick={() => setEdit({ isNew: true, live: true, freeTransport: true, goalAcres: 20, radiusKm: 40 })}><Plus className="h-5 w-5" /> {L("Kampeni mpya", "New campaign")}</Button>
      <Load q={camps}>
        {(d) => d.results.length === 0 ? <Note>{L("Bado hakuna kampeni.", "No campaigns yet.")}</Note> : (
          <div className="flex flex-col gap-3">
            {d.results.map((c) => (
              <Card key={c.id} className="flex flex-col gap-3">
                <button type="button" className="flex min-h-11 items-start justify-between gap-3 text-left" onClick={() => setEdit(c)}>
                  <span><span className="block text-[17px] font-semibold">{c.name}, {c.region}</span><span className="text-[13px] text-muted-foreground">{dateRange(c.startsOn, c.endsOn, lang)}</span></span>
                  {!c.live && <Badge>{L("Imefichwa", "Hidden")}</Badge>}
                </button>
                <Button look="soft" small busy={announce.isPending} disabled={!c.live} onClick={() => announce.mutate(c.id, { onSuccess: (r) => toast.success(L(`Imetumwa kwa watu ${r.sent}.`, `Sent to ${r.sent} people.`)) })}><Megaphone className="h-5 w-5" /> {L("Tangaza kwa wakulima", "Announce to farmers")}</Button>
              </Card>
            ))}
          </div>
        )}
      </Load>
      <h2 className="mt-2 text-[17px] font-semibold">{L("Vikundi", "Groups")}</h2>
      <Load q={groups}>
        {(d) => d.results.length === 0 ? <Note>{L("Hakuna kikundi.", "No groups.")}</Note> : (
          <div className="flex flex-col gap-3">
            {d.results.map((g) => (
              <Card key={g.id} className="flex flex-col gap-3">
                <div><h3 className="text-[17px] font-semibold">{g.place}, {day(g.day)}</h3><Hint>{L(`Ekari ${g.acres} kati ya ${g.goalAcres}`, `${g.acres} of ${g.goalAcres} acres`)}. {({ asked: L("Imeombwa", "Asked"), open: L("Wazi", "Open"), confirmed: L("Imethibitishwa", "Confirmed"), closed: L("Imefungwa", "Closed") } as Record<string, string>)[g.status]}</Hint></div>
                {g.people.length > 0 && <Lines rows={g.people.map((p) => ({ k: p.name, s: p.phone, v: p.acres }))} />}
                <div className="flex gap-2">
                  {g.status === "asked" && <Button small className="flex-1" busy={act.isPending} onClick={() => act.mutate({ id: g.id, what: "open" })}>{L("Fungua", "Open")}</Button>}
                  <Button small look="danger" className="flex-1" onClick={() => window.confirm(L("Funga kikundi hiki?", "Close this group?")) && act.mutate({ id: g.id, what: "close" })}>{L("Funga", "Close")}</Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </Load>
    </>
  );
};
export default Campaigns;
