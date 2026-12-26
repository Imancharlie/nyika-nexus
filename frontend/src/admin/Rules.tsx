import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Back, Button, Card, Chips, Field, Hint, Load, fieldClass } from "@/app/kit";
import { useL } from "@/lib/l";
import { adminApi, useAdminMutation, useAdminQuery } from "./lib";

type S = Record<string, string | number | null | Record<string, string[]>> & { alerts: Record<string, string[]> };
const ROLES = [["manager", "Meneja", "Manager"], ["agronomist", "Mtaalamu wa kilimo", "Agronomist"], ["pilot", "Rubani", "Pilot"], ["finance", "Fedha", "Finance"]] as const;
const EVENTS = [["order", "Oda mpya", "New order"], ["payment", "Malipo ya kuhakiki", "Payment to check"], ["group", "Kikundi kipya", "New group"], ["question", "Swali jipya", "New question"]] as const;

/** Prices, trip size, payment details and who is told about what. */
const Rules = () => {
  const { L } = useL();
  const go = useNavigate();
  const q = useAdminQuery<S>("/admin/settings/");
  const [f, setF] = useState<S | null>(null);
  useEffect(() => { if (q.data) setF(q.data); }, [q.data]);
  const save = useAdminMutation((b: S) => adminApi.patch<S>("/admin/settings/", b), L("Imehifadhiwa", "Saved"));
  const num = (k: string, label: string, hint?: string) => (
    <Field label={label} hint={hint}><input inputMode="numeric" className={fieldClass} value={String(f?.[k] ?? "")} onChange={(e) => setF({ ...f!, [k]: e.target.value === "" ? null : Number(e.target.value.replace(/\D/g, "")) })} /></Field>
  );
  const txt = (k: string, label: string) => (
    <Field label={label}><input className={fieldClass} value={String(f?.[k] ?? "")} onChange={(e) => setF({ ...f!, [k]: e.target.value })} /></Field>
  );
  const toggle = (ev: string, role: string) => setF({ ...f!, alerts: { ...f!.alerts, [ev]: f!.alerts[ev].includes(role) ? f!.alerts[ev].filter((r) => r !== role) : [...f!.alerts[ev], role] } });
  return (
    <>
      <Back to="/admin" title={L("Bei na arifa", "Prices and alerts")} />
      <Load q={q}>{() => null}</Load>
      {f && (
        <>
          <Card className="flex flex-col gap-3">
            <h2 className="text-[17px] font-semibold">{L("Safari", "Trips")}</h2>
            {num("transport", L("Usafiri (TZS)", "Transport (TZS)"), L("Tupu = tunathibitisha kila oda", "Empty = we confirm each order"))}
            {num("ownDayAcres", L("Ekari za siku yake", "Acres for an own day"))}
            {num("tripGoalAcres", L("Ekari za safari ya pamoja", "Acres for a shared trip"))}
            {num("holdHours", L("Saa za kushikilia siku", "Hours to hold a day"))}
          </Card>
          <Card className="flex flex-col gap-3">
            <h2 className="text-[17px] font-semibold">{L("Udongo", "Soil")}</h2>
            {num("soilBasic", L("Kipimo cha msingi (TZS)", "Basic test (TZS)"))}
            {num("soilFull", L("Kipimo kamili (TZS)", "Full test (TZS)"))}
          </Card>
          <Card className="flex flex-col gap-3">
            <h2 className="text-[17px] font-semibold">{L("Malipo", "Payments")}</h2>
            {txt("lipaNetwork", L("Mtandao wa Lipa Namba", "Lipa Namba network"))}{txt("lipaNumber", "Lipa Namba")}{txt("lipaName", L("Jina la Lipa Namba", "Lipa Namba name"))}
            {txt("bankName", L("Benki", "Bank"))}{txt("bankAccountName", L("Jina la akaunti", "Account name"))}{txt("bankAccountNumber", L("Namba ya akaunti", "Account number"))}
            {num("paymentCheckMinutes", L("Dakika za kuhakiki", "Minutes to check"))}{txt("supportPhone", L("Simu ya msaada", "Support phone"))}
          </Card>
          <Card className="flex flex-col gap-3">
            <div><h2 className="text-[17px] font-semibold">{L("Nani anaarifiwa", "Who is alerted")}</h2><Hint>{L("SMS na arifa ya simu.", "By SMS and push.")}</Hint></div>
            {EVENTS.map(([ev, sw, en]) => (
              <div key={ev} className="flex flex-col gap-2"><span className="text-[15px] font-semibold">{L(sw, en)}</span>
                <Chips label={L(sw, en)} value={f.alerts[ev] ?? []} onChange={(r: string) => toggle(ev, r)} options={ROLES.map(([v, a, b]) => ({ v, label: L(a, b) }))} /></div>
            ))}
          </Card>
          <Button busy={save.isPending} onClick={() => save.mutate(f, { onSuccess: () => go("/admin") })}>{L("Hifadhi", "Save")}</Button>
        </>
      )}
    </>
  );
};
export default Rules;
