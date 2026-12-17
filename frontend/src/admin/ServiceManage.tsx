import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button, Card, Chips, Field, Hint, fieldClass } from "@/app/kit";
import { useL } from "@/lib/l";
import { usePackages } from "@/hooks/useApi";
import { adminApi, useAdminMutation } from "./lib";
import type { ServicePackage } from "@/types";

/** Staff see this above the services: change a name, price or whether it is shown. */
const ServiceManage = () => {
  const { L } = useL();
  const q = usePackages();
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<ServicePackage | null>(null);
  const save = useAdminMutation((p: ServicePackage) => adminApi.patch(`/admin/packages/${p.id}/`, { name: p.name, nameEn: p.nameEn, description: p.description, descriptionEn: p.descriptionEn, price: p.price, active: p.active }), L("Imehifadhiwa", "Saved"));
  if (!open) return <Button look="soft" small className="self-start" onClick={() => setOpen(true)}><Pencil className="h-5 w-5" /> {L("Badilisha huduma", "Edit services")}</Button>;
  const set = (k: keyof ServicePackage) => (e: { target: { value: string } }) => setEdit({ ...edit!, [k]: k === "price" ? Number(e.target.value.replace(/\D/g, "")) : e.target.value } as ServicePackage);
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between"><h2 className="text-[17px] font-semibold">{L("Badilisha huduma", "Edit services")}</h2><button type="button" className="min-h-11 px-2 text-sm font-bold text-brand" onClick={() => { setOpen(false); setEdit(null); }}>{L("Funga", "Close")}</button></div>
      {!edit ? (
        <div className="flex flex-col divide-y divide-border">{(q.data ?? []).map((p) => <button key={p.id} type="button" className="flex min-h-12 items-center justify-between py-2 text-left" onClick={() => setEdit(p)}><span className="font-semibold">{p.name}</span><span className="text-sm text-muted-foreground">{p.price || L("Bei tunathibitisha", "On request")}</span></button>)}</div>
      ) : (
        <>
          <Field label={L("Jina (Kiswahili)", "Name (Swahili)")}><input className={fieldClass} value={edit.name} onChange={set("name")} /></Field>
          <Field label={L("Jina (English)", "Name (English)")}><input className={fieldClass} value={edit.nameEn} onChange={set("nameEn")} /></Field>
          <Field label={L("Maelezo mafupi (Kiswahili)", "Short text (Swahili)")}><input className={fieldClass} value={edit.description} onChange={set("description")} /></Field>
          <Field label={L("Maelezo mafupi (English)", "Short text (English)")}><input className={fieldClass} value={edit.descriptionEn} onChange={set("descriptionEn")} /></Field>
          <Field label={edit.unit === "sample" ? L("Bei kwa sampuli (TZS)", "Price per sample (TZS)") : L("Bei kwa ekari (TZS)", "Price per acre (TZS)")}><input inputMode="numeric" className={fieldClass} value={edit.price || ""} onChange={set("price")} /></Field>
          <Hint>{L("Tupu au 0 = tunathibitisha bei kwa kila oda.", "Empty or 0 = we confirm the price per order.")}</Hint>
          <Chips label={L("Hali", "State")} value={edit.active ? "on" : "off"} onChange={(v: string) => setEdit({ ...edit, active: v === "on" })} options={[{ v: "on", label: L("Inaonekana", "Shown") }, { v: "off", label: L("Imefichwa", "Hidden") }]} />
          <Button busy={save.isPending} onClick={() => save.mutate(edit, { onSuccess: () => setEdit(null) })}>{L("Hifadhi", "Save")}</Button>
        </>
      )}
    </Card>
  );
};
export default ServiceManage;
