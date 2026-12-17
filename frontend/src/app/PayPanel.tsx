import { useEffect, useState } from "react";
import { Copy, Loader2, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { useConfig, useOrderSteps, usePaymentCheck } from "@/hooks/useField";
import { ApiError, normalizePhone, prettyPhone } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useL } from "@/lib/l";
import { formatTZS } from "@/lib/utils";
import { Button, Card, Choice, Field, Hint, Note, fieldClass } from "./kit";
import type { ServiceRequest } from "@/types";
import { warn } from "@/lib/warn";

type Way = "mobile" | "lipa" | "bank";

const copy = (text: string, done: string) => void navigator.clipboard?.writeText(text).then(() => toast.success(done));

const Account = ({ rows }: { rows: { k: string; v: string }[] }) => {
  const { L } = useL();
  return (
    <div className="flex flex-col divide-y divide-border rounded-[18px] bg-card px-4">
      {rows.map((r) => (
        <button key={r.k} type="button" onClick={() => copy(r.v, L("Imenakiliwa", "Copied"))} className="flex min-h-[52px] items-center justify-between gap-3 py-2 text-left">
          <span className="flex flex-col"><span className="text-[12.5px] text-muted-foreground">{r.k}</span><span className="text-[17px] font-semibold tracking-wide">{r.v}</span></span>
          <Copy className="h-[18px] w-[18px] text-muted-foreground" aria-label={L("Nakili", "Copy")} />
        </button>
      ))}
    </div>
  );
};

/** Payment: a request on the farmer's phone, a Lipa Namba code, or a bank payment. */
export const PayPanel = ({ order, onPaid }: { order: ServiceRequest; onPaid: () => void }) => {
  const { L } = useL();
  const { user } = useAuth();
  const { data: config } = useConfig();
  const { pay } = useOrderSteps();
  const [way, setWay] = useState<Way>(config?.paymentsEnabled ? "mobile" : config?.lipa ? "lipa" : "bank");
  const [phone, setPhone] = useState(user?.phone ? user.phone.replace("+255", "0") : "");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [waiting, setWaiting] = useState<number | null>(order.payment?.status === "inasubiri" && order.payment.method === "mobile" ? order.payment.id : null);
  const [slow, setSlow] = useState(false);
  const manual = order.payment?.status === "inasubiri" && order.payment.method !== "mobile" ? order.payment : null;
  const check = usePaymentCheck(waiting, onPaid);

  useEffect(() => {
    if (!waiting) return;
    setSlow(false);
    const t = window.setTimeout(() => setSlow(true), 60_000);
    return () => window.clearTimeout(t);
  }, [waiting]);
  useEffect(() => {
    if (check.data?.status === "imeshindikana") { setWaiting(null); setError(L("Malipo hayakukamilika. Jaribu tena au chagua njia nyingine.", "The payment did not go through. Try again or pick another way.")); }
  }, [check.data?.status, L]);

  const ways: { v: Way; name: string; info: string }[] = [
    ...(config?.paymentsEnabled ? [{ v: "mobile" as Way, name: L("Pesa kwa simu", "Mobile money"), info: L("Ombi litafika kwenye simu yako", "A request arrives on your phone") }] : []),
    ...(config?.lipa ? [{ v: "lipa" as Way, name: "Lipa Namba", info: L("Lipa kisha tuma namba ya muamala", "Pay, then send the transaction code") }] : []),
    ...(config?.bank ? [{ v: "bank" as Way, name: L("Benki", "Bank"), info: L("Hamisha kisha tuma namba ya kumbukumbu", "Transfer, then send the reference") }] : []),
  ];

  if (manual)
    return (
      <Card className="flex flex-col gap-2">
        <h2 className="text-[17px] font-semibold">{L("Tunahakiki malipo yako", "We are checking your payment")}</h2>
        <p className="text-[13px] text-muted-foreground">{L("Namba yako", "Your code")}: <b className="text-ink">{manual.code}</b>. {L(`Dakika ${config?.paymentCheckMinutes ?? 30} hivi saa za kazi. Tutakutumia SMS.`, `About ${config?.paymentCheckMinutes ?? 30} minutes in work hours. We will send an SMS.`)}</p>
      </Card>
    );

  if (waiting)
    return (
      <Card className="flex flex-col items-start gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-brand" />
        <h2 className="text-[19px] font-semibold">{L("Angalia simu yako", "Check your phone")}</h2>
        <p className="text-sm">{L(`Weka PIN kwenye ${prettyPhone(normalizePhone(phone) ?? phone)} kulipa ${formatTZS(order.price)}.`, `Enter your PIN on ${prettyPhone(normalizePhone(phone) ?? phone)} to pay ${formatTZS(order.price)}.`)}</p>
        <p className="text-[12.5px] text-muted-foreground">{L("Ukurasa huu utabadilika wenyewe. Weka PIN kwenye simu tu, si hapa.", "This page updates by itself. Enter your PIN on the phone only, never here.")}</p>
        {slow && <Button look="soft" small onClick={() => setWaiting(null)}>{L("Sijapata ombi", "I got no request")}</Button>}
      </Card>
    );

  if (ways.length === 0) return <Note>{L("Njia za kulipa hazijawekwa bado. Tupigie.", "Payment is not set up yet. Please call us.")} {config?.supportPhone}</Note>;

  const submit = () => {
    setError("");
    const body = way === "mobile" ? { method: way, phone: normalizePhone(phone) ?? "" } : { method: way, code };
    if (way === "mobile" && !body.phone) return warn(L("Namba si sahihi", "That number is not right"), L("Andika namba ya simu ya malipo, mfano 07XX XXX XXX.", "Type the phone number to pay from, like 07XX XXX XXX."));
    pay.mutate({ pk: order.pk, ...body } as never, {
      onSuccess: (r) => {
        if (r.gateway === "failed") return setError(L("Hatukuweza kutuma ombi. Jaribu tena.", "We could not send the request. Try again."));
        if (r.gateway === "pending_confirmation") setWaiting(r.payment.id);
        else toast.success(L("Tumepokea. Tunahakiki.", "Received. We are checking."));
      },
      onError: (e) => setError(e instanceof ApiError ? e.message : L("Imeshindikana. Jaribu tena.", "It failed. Try again.")),
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-[19px] font-semibold">{L("Utalipaje?", "How will you pay?")}</h2>
      {ways.length > 1 && ways.map((w) => <Choice key={w.v} on={way === w.v} onClick={() => { setWay(w.v); setError(""); }} title={w.name} sub={w.info} />)}
      {way === "mobile" && (
        <Field label={L("Namba ya simu ya kulipia", "Phone to pay from")} hint={L("Ombi litatokea kwenye simu hiyo.", "The request appears on that phone.")}>
          <input inputMode="tel" autoComplete="tel" className={fieldClass} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07XX XXX XXX" />
        </Field>
      )}
      {way === "lipa" && config?.lipa && <Account rows={[{ k: L("Mtandao", "Network"), v: config.lipa.network }, { k: "Lipa Namba", v: config.lipa.number }, { k: L("Jina", "Name"), v: config.lipa.name }, { k: L("Kiasi", "Amount"), v: String(order.price) }]} />}
      {way === "bank" && config?.bank && <Account rows={[{ k: L("Benki", "Bank"), v: config.bank.bank }, { k: L("Jina la akaunti", "Account name"), v: config.bank.name }, { k: L("Namba ya akaunti", "Account number"), v: config.bank.number }, { k: L("Sababu ya malipo", "Payment reason"), v: order.id }]} />}
      {way !== "mobile" && (
        <Field label={way === "lipa" ? L("Namba ya muamala kwenye SMS", "Transaction code in the SMS") : L("Namba ya kumbukumbu kwenye risiti", "Reference on the receipt")}>
          <input className={fieldClass} value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" placeholder="QK7X2M9P" />
        </Field>
      )}
      {error && <Note tone="alert">{error}</Note>}
      <Button busy={pay.isPending} onClick={submit}>{way === "mobile" ? <><Smartphone className="h-5 w-5" /> {L(`Tuma ombi, ${formatTZS(order.price)}`, `Send request, ${formatTZS(order.price)}`)}</> : L("Nimelipa", "I have paid")}</Button>
      <Hint>{L("Weka PIN kwenye simu tu, kamwe si kwenye programu hii.", "Enter your PIN on the phone only, never in this app.")}</Hint>
    </div>
  );
};
