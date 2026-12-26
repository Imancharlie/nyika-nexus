import { useState } from "react";
import { Bell, CircleAlert, CircleCheck, MessageSquareText, Sparkles, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { API_BASE, api, ApiError } from "@/lib/api";
import { useConfig } from "@/hooks/useField";
import { pushOn, turnOnPush } from "@/lib/push";
import { useL } from "@/lib/l";
import { cn } from "@/lib/utils";
import { Badge, Button, Card, Field, Hint, Load, Round, Title, fieldClass } from "@/app/kit";
import { adminApi, useAdminMutation, useAdminQuery } from "../lib";

type Kind = "payment" | "sms" | "push" | "ai";
type Check = { ok: boolean; detail: string; detailEn?: string };
type Integration = {
  check?: Check | null;
  kind: Kind; enabled: boolean; configured: boolean; ready: boolean; publicFields: string[]; secretFields: string[]; requiredFields: string[];
  config: Record<string, string>; secrets: Record<string, { set: boolean; masked: string }>; updatedAt: string;
};

const INFO: Record<Kind, { icon: JSX.Element; name: [string, string]; does: [string, string]; where?: [string, string] }> = {
  payment: { icon: <Wallet strokeWidth={1.7} />, name: ["Malipo: Snippe", "Payments: Snippe"], does: ["Mkulima analipa kwa simu yake", "Farmers pay from their phone"], where: ["https://snippe.sh", "snippe.sh"] },
  sms: { icon: <MessageSquareText strokeWidth={1.7} />, name: ["SMS: Beem Africa", "SMS: Beem Africa"], does: ["Namba za uthibitisho, bei na arifa", "Codes, prices and alerts"], where: ["https://beem.africa", "beem.africa"] },
  ai: { icon: <Sparkles strokeWidth={1.7} />, name: ["Mshauri: Claude", "Advisor: Claude"], does: ["Anajibu maswali ya wakulima", "Answers farmers' questions"], where: ["https://console.anthropic.com", "console.anthropic.com"] },
  push: { icon: <Bell strokeWidth={1.7} />, name: ["Arifa za simu", "Phone notifications"], does: ["Tayari. Hazihitaji akaunti.", "Ready. No account needed."] },
};
const ORDER: Kind[] = ["payment", "sms", "ai", "push"];

const LABEL: Record<string, [string, string]> = {
  business_email: ["Barua pepe ya biashara", "Business email"], callback_url: ["Webhook URL (iweke kwenye Snippe)", "Webhook URL (add it in Snippe)"],
  api_key: ["API key", "API key"], webhook_secret: ["Webhook secret", "Webhook secret"], sender_id: ["Sender ID iliyoidhinishwa", "Approved sender ID"],
  secret_key: ["Secret key", "Secret key"], model: ["Modeli", "Model"], contact: ["Barua pepe au tovuti yenu", "Your email or website"],
};
const HOLDER: Record<string, string> = { "payment.api_key": "snp_…", "payment.webhook_secret": "whsec_…", "ai.api_key": "sk-ant-…" };
const HIDE = ["public_key", "private_key", "base_url"];
const MODELS: [string, string, string][] = [["claude-sonnet-5-5", "Sonnet 5.5, inapendekezwa", "Sonnet 5.5, recommended"], ["claude-opus-5-5", "Opus 5.5, bora zaidi", "Opus 5.5, strongest"], ["claude-haiku-5-5", "Haiku 5.5, nafuu", "Haiku 5.5, cheapest"]];

const webhook = () => new URL(`${API_BASE}/payments/webhook/`, location.origin).href;

/** What the provider said about the saved keys, in plain words. */
const Result = ({ check }: { check: Check }) => {
  const { L } = useL();
  return (
    <p role="status" className={cn("flex items-start gap-2.5 rounded-2xl p-4 text-[14px] font-medium leading-snug", check.ok ? "bg-brand-tint text-brand-deep" : "bg-alert/10 text-alert")}>
      {check.ok ? <CircleCheck className="h-5 w-5 shrink-0" /> : <CircleAlert className="h-5 w-5 shrink-0" />}
      <span className="min-w-0 break-words">{L(check.detail, check.detailEn || check.detail)}</span>
    </p>
  );
};

/** `check` and `open` live in the page, because the card is drawn again after each save. */
const One = ({ item, check, onCheck, open, setOpen }: { item: Integration; check?: Check | null; onCheck: (c: Check | null) => void; open: boolean; setOpen: (v: boolean) => void }) => {
  const { L } = useL();
  const info = INFO[item.kind];
  const { data: config } = useConfig();
  const [values, setValues] = useState<Record<string, string>>(() => ({ ...item.config, ...(item.kind === "payment" && !item.config.callback_url ? { callback_url: webhook() } : {}) }));
  const [secrets, setSecrets] = useState<Record<string, string>>({});
  const [phone, setPhone] = useState("");
  const [testing, setTesting] = useState(false);
  const path = `/admin/integrations/${item.kind}/`;
  const save = useAdminMutation((b: Record<string, unknown>) => adminApi.put<Integration>(path, b), L("Imehifadhiwa", "Saved"));
  const toggle = useAdminMutation((enabled: boolean) => adminApi.put<Integration>(path, { enabled }));

  const test = async () => {
    setTesting(true);
    try {
      if (item.kind === "push" && config?.pushKey && !(await pushOn())) await turnOnPush(config.pushKey);
      const r = await api.post<Check>(path, { phone });
      onCheck({ ...r, detail: r.detail || L("Inafanya kazi.", "It works.") });
    } catch (e) { toast.error(e instanceof ApiError ? e.message : L("Imeshindikana", "It failed")); }
    setTesting(false);
  };

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Round>{info.icon}</Round>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 min-w-0 flex-1 flex-col justify-center text-left">
          <span className="text-base font-semibold">{L(...info.name)}</span>
          <span className="text-[12.5px] text-muted-foreground">{item.ready ? L(...info.does) : item.configured ? L("Imejazwa, imezimwa", "Filled in, switched off") : L("Bonyeza kuweka funguo", "Tap to add the keys")}</span>
        </button>
        {item.configured ? <Switch checked={item.enabled} disabled={toggle.isPending} onCheckedChange={(v) => toggle.mutate(v, { onSuccess: (r) => onCheck(r.check ?? null), onError: (e) => { if (e instanceof ApiError && e.data?.check) { onCheck(e.data.check as Check); setOpen(true); } } })} aria-label={L(...info.name)} /> : <Badge>{L("Bado", "Not set")}</Badge>}
      </div>
      {check && <Result check={check} />}
      {open && (
        <form className="flex flex-col gap-3 border-t border-border pt-4" onSubmit={(e) => { e.preventDefault(); save.mutate({ config: values, secrets }, { onSuccess: (r) => { setSecrets({}); onCheck(r.check ?? null); setOpen(false); } }); }}>
          {info.where && <Hint>{L("Funguo unazipata hapa:", "Get the keys here:")} <a className="font-semibold text-brand underline" href={info.where[0]} target="_blank" rel="noopener noreferrer">{info.where[1]}</a></Hint>}
          {item.publicFields.filter((f) => !HIDE.includes(f)).map((f) => (
            <Field key={f} label={L(...(LABEL[f] ?? [f, f]))}>
              {f === "model" ? (
                <select className={fieldClass} value={values[f]} onChange={(e) => setValues({ ...values, [f]: e.target.value })}>
                  {!MODELS.some(([v]) => v === values[f]) && <option value={values[f]}>{values[f]}</option>}
                  {MODELS.map(([v, sw, en]) => <option key={v} value={v}>{L(sw, en)}</option>)}
                </select>
              ) : <input className={fieldClass} value={values[f] ?? ""} autoComplete="off" onChange={(e) => setValues({ ...values, [f]: e.target.value })} />}
            </Field>
          ))}
          {item.secretFields.filter((f) => !HIDE.includes(f)).map((f) => (
            <Field key={f} label={L(...(LABEL[f] ?? [f, f]))} hint={item.secrets[f]?.set ? L(`Ipo: ${item.secrets[f].masked}. Acha wazi kuibakiza.`, `Saved: ${item.secrets[f].masked}. Leave empty to keep it.`) : undefined}>
              <input type="password" autoComplete="new-password" className={fieldClass} placeholder={HOLDER[`${item.kind}.${f}`] ?? ""} value={secrets[f] ?? ""} onChange={(e) => setSecrets({ ...secrets, [f]: e.target.value.trim() })} />
            </Field>
          ))}
          <Button type="submit" busy={save.isPending}>{item.kind === "push" ? L("Hifadhi", "Save") : L("Hifadhi na kagua", "Save and check")}</Button>
          {item.configured && (
            <div className="flex items-end gap-2">
              {item.kind === "sms" && <div className="min-w-0 flex-1"><Field label={L("Simu ya kujaribu", "Phone to test")}><input inputMode="tel" className={fieldClass} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07XX XXX XXX" /></Field></div>}
              <Button look="soft" className={item.kind === "sms" ? "" : "flex-1"} busy={testing} onClick={() => void test()}>{L("Jaribu", "Test")}</Button>
            </div>
          )}
        </form>
      )}
    </Card>
  );
};

const Integrations = () => {
  const { L } = useL();
  const q = useAdminQuery<Integration[]>("/admin/integrations/");
  const [checks, setChecks] = useState<Partial<Record<Kind, Check | null>>>({});
  const [opened, setOpened] = useState<Partial<Record<Kind, boolean>>>({});
  return (
    <div className="flex flex-col gap-3">
      <Title>{L("Funguo za huduma", "Service keys")}</Title>
      <Hint>{L("Funguo hufichwa kabla ya kuhifadhiwa na hazionyeshwi tena.", "Keys are encrypted and never shown again.")}</Hint>
      <Load q={q}>{(list) => <div className="flex flex-col gap-3">{ORDER.map((k) => list.find((i) => i.kind === k)).filter((i): i is Integration => !!i).map((i) => <One key={`${i.kind}-${i.updatedAt}`} item={i} check={checks[i.kind]} onCheck={(c) => setChecks((o) => ({ ...o, [i.kind]: c }))} open={!!opened[i.kind]} setOpen={(v) => setOpened((o) => ({ ...o, [i.kind]: v }))} />)}</div>}</Load>
    </div>
  );
};
export default Integrations;
