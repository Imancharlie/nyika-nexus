import { useEffect, useState, type ReactNode } from "react";
import { Copy, ImagePlus, Loader2, Smartphone, X } from "lucide-react";
import { toast } from "sonner";
import { useConfig, useOrderSteps, usePaymentCheck, type PayBody } from "@/hooks/useField";
import { ApiError, normalizePhone, prettyPhone } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useL } from "@/lib/l";
import { formatTZS } from "@/lib/utils";
import { Button, Card, Choice, Field, Hint, Note, fieldClass } from "./kit";
import type { ServiceRequest } from "@/types";
import { warn } from "@/lib/warn";

type Way = "mobile" | "lipa" | "bank";

const copy = (text: string, done: string) => void navigator.clipboard?.writeText(text).then(() => toast.success(done));

/** Known banks and mobile-money networks. Put the real logo at public/logos/<key>.png and it replaces the coloured badge. */
const BRANDS: [RegExp, string, string, string][] = [
  [/crdb/i, "crdb", "CRDB", "#0a6b3a"], [/nmb/i, "nmb", "NMB", "#0057a8"], [/nbc/i, "nbc", "NBC", "#003b7a"],
  [/m-?pesa|vodacom/i, "mpesa", "M-Pesa", "#e60000"], [/tigo|mixx|yas/i, "tigo", "Tigo", "#0b5fa5"],
  [/airtel/i, "airtel", "Airtel", "#e40000"], [/halo/i, "halopesa", "Halo", "#f58220"],
];
export const BrandMark = ({ name, size = 40 }: { name: string; size?: number }) => {
  const [broken, setBroken] = useState(false);
  const hit = BRANDS.find(([re]) => re.test(name));
  const key = hit?.[1] ?? "";
  const label = hit?.[2] ?? (name.trim().slice(0, 3).toUpperCase() || "?");
  const color = hit?.[3] ?? "#1C7442";
  if (key && !broken) return <img src={`/logos/${key}.png`} alt={name} onError={() => setBroken(true)} style={{ height: size, width: size }} className="rounded-lg object-contain" />;
  return <span aria-label={name} style={{ height: size, width: size, background: color, fontSize: size * (label.length > 4 ? 0.24 : 0.3) }} className="grid shrink-0 whitespace-nowrap place-items-center rounded-lg font-extrabold tracking-tight text-white">{label}</span>;
};

/** The one number to copy, with who it belongs to shown as a logo. */
const NumberCard = ({ brand, caption, value, note }: { brand: string; caption: string; value: string; note?: string }) => {
  const { L } = useL();
  return (
    <button type="button" onClick={() => copy(value, L("Imenakiliwa", "Copied"))} className="press flex min-h-[64px] items-center gap-3 rounded-[18px] bg-card px-3.5 py-2 text-left">
      <BrandMark name={brand} />
      <span className="flex min-w-0 flex-1 flex-col"><span className="text-[12.5px] text-muted-foreground">{caption}</span><span className="text-[20px] font-bold tracking-wide tabular-nums">{value}</span>{note && <span className="text-[12px] text-muted-foreground">{note}</span>}</span>
      <Copy className="h-[18px] w-[18px] shrink-0 text-muted-foreground" aria-label={L("Nakili", "Copy")} />
    </button>
  );
};

/** Payment: a request on the farmer's phone, a Lipa Namba code, or a bank payment. */
export const PayPanel = ({ order, onPaid }: { order: ServiceRequest; onPaid: () => void }) => {
  const { L } = useL();
  const { user } = useAuth();
  const { data: config } = useConfig();
  const { pay } = useOrderSteps();
  const [way, setWay] = useState<Way>(config?.paymentsEnabled ? "mobile" : config?.bank ? "bank" : "lipa");
  const [phone, setPhone] = useState(user?.phone ? user.phone.replace("+255", "0") : "");
  const [payerName, setPayerName] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [waiting, setWaiting] = useState<number | null>(order.payment?.status === "inasubiri" && order.payment.method === "mobile" ? order.payment.id : null);
  const [slow, setSlow] = useState(false);
  const manual = order.payment?.status === "inasubiri" && order.payment.method !== "mobile" ? order.payment : null;
  const check = usePaymentCheck(waiting, onPaid);

  useEffect(() => {
    if (!proof) return setPreview("");
    const url = URL.createObjectURL(proof);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [proof]);
  useEffect(() => {
    if (!waiting) return;
    setSlow(false);
    const t = window.setTimeout(() => setSlow(true), 60_000);
    return () => window.clearTimeout(t);
  }, [waiting]);
  useEffect(() => {
    if (check.data?.status === "imeshindikana") { setWaiting(null); setError(L("Malipo hayakukamilika. Jaribu tena au chagua njia nyingine.", "The payment did not go through. Try again or pick another way.")); }
  }, [check.data?.status, L]);

  const ways: { v: Way; name: string; icon: ReactNode; best?: boolean }[] = [
    ...(config?.paymentsEnabled ? [{ v: "mobile" as Way, name: L("Pesa kwa simu", "Mobile money"), icon: <Smartphone className="h-9 w-9 text-brand" />, best: true }] : []),
    ...(config?.bank ? [{ v: "bank" as Way, name: L("Benki", "Bank"), icon: <BrandMark name={config.bank.bank} size={36} /> }] : []),
    ...(config?.lipa ? [{ v: "lipa" as Way, name: "Lipa Namba", icon: <BrandMark name={config.lipa.network} size={36} /> }] : []),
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
    const body: PayBody = way === "mobile" ? { method: way, phone: normalizePhone(phone) ?? "" } : { method: way, payerName: payerName.trim(), proof };
    if (way === "mobile" && !body.phone) return warn(L("Namba si sahihi", "That number is not right"), L("Andika namba ya simu ya malipo, mfano 07XX XXX XXX.", "Type the phone number to pay from, like 07XX XXX XXX."), "phone");
    if (way !== "mobile" && payerName.trim().length < 3 && !proof) return warn(L("Tuambie nani amelipa", "Tell us who paid"), L("Andika jina la akaunti iliyolipa, au weka picha ya muamala.", "Type the name on the account that paid, or add a screenshot of the transaction."), "payer");
    pay.mutate({ pk: order.pk, ...body }, {
      onSuccess: (r) => {
        if (r.gateway === "failed") return setError(L("Hatukuweza kutuma ombi. Jaribu tena.", "We could not send the request. Try again."));
        if (r.gateway === "pending_confirmation") setWaiting(r.payment.id);
        else toast.success(L("Tumepokea. Tunahakiki.", "Received. We are checking."));
      },
      onError: (e) => setError(e instanceof ApiError ? e.message : L("Imeshindikana. Jaribu tena.", "It failed. Try again.")),
    });
  };

  const manualWay = way !== "mobile";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[19px] font-semibold">{L("Namna ya kulipia", "How to pay")}</h2>
        <span className="text-[17px] font-bold tabular-nums">{formatTZS(order.price)}</span>
      </div>
      <div role="radiogroup" aria-label={L("Namna ya kulipia", "How to pay")} className={`grid gap-2 ${ways.length >= 3 ? "grid-cols-3" : ways.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
        {ways.map((w) => (
          <button key={w.v} type="button" role="radio" aria-checked={way === w.v} onClick={() => { setWay(w.v); setError(""); }}
            className={`press relative flex min-h-[92px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 px-1.5 pb-2 pt-3 text-center text-[13.5px] font-semibold leading-tight ${way === w.v ? "border-brand bg-brand-tint text-brand-deep" : "border-transparent bg-card text-ink"}`}>
            {w.best && <span className="absolute -top-2.5 rounded-full bg-brand px-2 py-0.5 text-[10.5px] font-bold text-white">{L("Inapendekezwa", "Recommended")}</span>}
            {w.icon}{w.name}
          </button>
        ))}
      </div>

      {way === "mobile" && (
        <Field name="phone" label={L("Namba ya simu ya kulipia", "Phone number to pay from")} hint={L("Utapata ombi kwenye simu. Weka PIN hapo, malipo yanakamilika yenyewe.", "A request arrives on the phone. Enter your PIN there and the payment completes by itself.")}>
          <input inputMode="tel" autoComplete="tel" className={fieldClass} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07XX XXX XXX" />
        </Field>
      )}

      {manualWay && (
        <>
          {way === "lipa" && config?.lipa && <NumberCard brand={config.lipa.network} caption={`${L("Lipa Namba", "Lipa Namba")}, ${config.lipa.network}`} value={config.lipa.number} />}
          {way === "bank" && config?.bank && <NumberCard brand={config.bank.bank} caption={`${config.bank.bank}, ${L("namba ya akaunti", "account number")}`} value={config.bank.number} note={`${L("Kumbukumbu", "Reference")}: ${order.id}`} />}
          <p className="-mb-1 text-[13.5px] text-muted-foreground">{L("Ukishalipa, tuambie jina la aliyelipa au weka picha ya risiti.", "Once you have paid, give the payer's name or add a picture of the receipt.")}</p>
          <div data-field="payer" className="flex items-stretch gap-2">
            <input aria-label={L("Jina la akaunti iliyolipa", "Name on the account that paid")} className={`${fieldClass} min-w-0 flex-1`} autoComplete="name" value={payerName} onChange={(e) => setPayerName(e.target.value)} placeholder={L("Jina la aliyelipa", "Name of the payer")} />
            {!proof && (
              <label className="press grid h-12 w-12 shrink-0 cursor-pointer place-items-center rounded-2xl bg-card text-brand" title={L("Weka picha ya risiti", "Add a receipt picture")}>
                <ImagePlus className="h-6 w-6" aria-label={L("Weka picha ya risiti", "Add a receipt picture")} />
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) setProof(f); e.target.value = ""; }} />
              </label>
            )}
          </div>
          {proof && (
            <div className="flex items-center gap-3 rounded-2xl bg-card p-2">
              {preview && <img src={preview} alt="" className="h-12 w-12 rounded-xl object-cover" />}
              <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{proof.name}</span>
              <button type="button" aria-label={L("Ondoa picha", "Remove the picture")} onClick={() => setProof(null)} className="press grid h-11 w-11 place-items-center rounded-full text-muted-foreground"><X className="h-5 w-5" /></button>
            </div>
          )}
        </>
      )}

      {error && <Note tone="alert">{error}</Note>}
      <Button busy={pay.isPending} onClick={submit}>{way === "mobile" ? <><Smartphone className="h-5 w-5" /> {L(`Lipa ${formatTZS(order.price)}`, `Pay ${formatTZS(order.price)}`)}</> : L("Nimelipa, tuma", "I have paid, send")}</Button>
      <Hint>{manualWay ? L("Tunahakiki pesa ikifika, kisha tunakutumia SMS.", "We check the money arrived, then send you an SMS.") : L("Weka PIN kwenye simu tu, kamwe si kwenye programu hii.", "Enter your PIN on the phone only, never in this app.")}</Hint>
    </div>
  );
};
