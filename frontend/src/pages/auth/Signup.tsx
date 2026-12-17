import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Button, Field, fieldClass } from "@/app/kit";
import AuthShell, { AuthField, FormError, PasswordField, PhoneInput } from "@/components/auth/AuthShell";
import CodeInput, { Resend } from "@/components/auth/CodeInput";
import { EASY_PASSWORD, WRONG_CODE, authError, localPhone } from "@/components/auth/errors";
import { useAuth, type AuthPayload } from "@/context/AuthContext";
import { api, ApiError, normalizePhone } from "@/lib/api";
import { useL } from "@/lib/l";
import { TZ_REGIONS } from "@/lib/regions";

/** Kept while this tab is open, so nothing is lost when the farmer leaves to read the SMS. */
type Progress = { phone: string; name?: string; until?: number; ticket?: string; verified?: boolean };
const KEY = "agrimika_signup";
const read = (): Progress | null => {
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? "null"); } catch { return null; }
};

const Signup = () => {
  const { L, lang } = useL();
  const { acceptAuth } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const [params] = useSearchParams();
  const [saved, setSaved] = useState<Progress | null>(read);
  const [phone, setPhone] = useState(() => localPhone(saved?.phone ?? normalizePhone(params.get("phone") ?? "") ?? ""));
  const [code, setCode] = useState("");
  const [name, setName] = useState(() => saved?.name ?? "");
  const [form, setForm] = useState({ region: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [taken, setTaken] = useState(false);
  const [busy, setBusy] = useState(false);
  const step = !saved ? 1 : saved.ticket ? 3 : 2;

  const keep = (p: Progress | null) => {
    if (p) sessionStorage.setItem(KEY, JSON.stringify(p));
    else sessionStorage.removeItem(KEY);
    setSaved(p);
    setErrors({});
    setCode("");
  };
  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  const hasAccount = (err: unknown) => {
    if (!(err instanceof ApiError) || err.data?.code !== "has_account") return false;
    keep(null);
    setTaken(true);
    return true;
  };

  const sendCode = async (number: string, who = saved?.name ?? name.trim()) => {
    const r = await api.post<{ codeSent: boolean; phone: string; resendIn?: number; ticket?: string }>("/auth/signup/request/", { phone: number, language: lang }, false);
    keep(r.codeSent ? { phone: r.phone, name: who, until: Date.now() + (r.resendIn ?? 60) * 1000 } : { phone: r.phone, name: who, ticket: r.ticket });
  };

  const submitPhone = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const number = normalizePhone(phone);
    const found: Record<string, string> = {};
    if (!name.trim()) found.name = L("Andika jina lako.", "Enter your name.");
    if (!number) found.phone = L("Weka namba sahihi, mfano 0712 345 678.", "Enter a valid number, e.g. 0712 345 678.");
    if (!number || found.name) {
      setErrors(found);
      return document.getElementById(found.name ? "name" : "phone")?.focus();
    }
    setBusy(true);
    try {
      await sendCode(number);
    } catch (err) {
      if (!hasAccount(err)) setErrors({ form: authError(err, L) });
    } finally {
      setBusy(false);
    }
  };

  const submitCode = async (value: string) => {
    if (!saved || busy || value.length !== 6) return;
    setBusy(true);
    setErrors({});
    try {
      const { ticket } = await api.post<{ ticket: string }>("/auth/signup/confirm/", { phone: saved.phone, code: value }, false);
      keep({ phone: saved.phone, name: saved.name, ticket, verified: true });
    } catch (err) {
      setCode("");
      setErrors({ code: authError(err, L, L(...WRONG_CODE)) });
    } finally {
      setBusy(false);
    }
  };

  const submitDetails = async (e: FormEvent) => {
    e.preventDefault();
    if (!saved?.ticket || busy) return;
    const found: Record<string, string> = {};
    if (form.password.length < 8) found.password = L("Weka herufi 8 au zaidi.", "Use 8 characters or more.");
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) return document.getElementById(first)?.focus();
    setBusy(true);
    try {
      // "Asha Juma Said": the first word is the first name, the rest is the surname.
      const [firstName, ...rest] = (saved.name ?? "").trim().split(/\s+/);
      const user = await api.post<AuthPayload>("/auth/register/", { ...form, firstName, lastName: rest.join(" "), ticket: saved.ticket, language: lang }, false);
      sessionStorage.removeItem(KEY);
      acceptAuth(user);
      // Next: the farm steps. They can be skipped, and the home page reminds the farmer to finish them.
      navigate("/shamba/ongeza", { replace: true, state: { welcome: true, next: from && from !== "/" ? from : "/" } });
    } catch (err) {
      if (hasAccount(err)) return;
      if (err instanceof ApiError && err.data?.code === "start_again") {
        keep(null);
        return setErrors({ form: L("Muda umeisha. Thibitisha namba yako tena.", "Time ran out. Confirm your number again.") });
      }
      setErrors(err instanceof ApiError && err.field("password") ? { password: L(...EASY_PASSWORD) } : { form: authError(err, L) });
    } finally {
      setBusy(false);
    }
  };

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => {
    setForm({ ...form, [key]: e.target.value });
    setErrors(({ [key]: _gone, ...rest }) => rest);
  };

  if (step === 2)
    return (
      <AuthShell step={2} onBack={() => keep(null)} title={L("Weka msimbo", "Enter the code")}
        subtitle={<>{L("Tumeutuma kwa SMS kwenda", "We sent it by SMS to")} <b className="whitespace-nowrap text-ink">{localPhone(saved.phone)}</b></>}
        footer={<button type="button" onClick={() => keep(null)} className="min-h-11 font-bold text-brand">{L("Badilisha namba", "Change number")}</button>}>
        <form onSubmit={(e) => { e.preventDefault(); void submitCode(code); }} className="flex flex-col gap-4">
          <CodeInput value={code} onChange={(v) => { setCode(v); if (v) setErrors({}); }} onComplete={submitCode} error={!!errors.code} />
          {errors.code && <p role="alert" className="text-[13px] font-semibold text-alert">{errors.code}</p>}
          <Button type="submit" busy={busy} disabled={code.length !== 6}>{L("Thibitisha", "Confirm")}</Button>
          <Resend until={saved.until ?? 0} onResend={async () => {
            try { await sendCode(saved.phone); toast.success(L("Msimbo mpya umetumwa.", "A new code was sent.")); }
            catch (err) { if (!hasAccount(err)) setErrors({ code: authError(err, L) }); }
          }} />
        </form>
      </AuthShell>
    );

  if (step === 3)
    return (
      <AuthShell step={3} onBack={() => keep(null)} title={L("Weka nenosiri", "Choose a password")}
        subtitle={<>{saved.name && <>{saved.name} · </>}{localPhone(saved.phone)}{saved.verified && <b className="text-brand"> · {L("Imethibitishwa", "Confirmed")}</b>}</>}>
        <form onSubmit={submitDetails} noValidate className="flex flex-col gap-4">
          <FormError message={errors.form} />
          {/* Lets the phone save the password together with the number. */}
          <input type="text" name="username" autoComplete="username" value={saved.phone} readOnly hidden />
          <Field label={L("Mkoa (si lazima)", "Region (optional)")}>
            <select className={`${fieldClass} min-h-[56px]`} value={form.region} onChange={set("region")}>
              <option value="">{L("Chagua mkoa", "Choose region")}</option>
              {TZ_REGIONS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </Field>
          <PasswordField autoFocus label={L("Nenosiri", "Password")} name="password" autoComplete="new-password" value={form.password} onChange={set("password")} error={errors.password} hint={L("Herufi 8 au zaidi.", "8 characters or more.")} />
          <Button type="submit" busy={busy} className="mt-2">{L("Fungua akaunti", "Create account")}</Button>
        </form>
      </AuthShell>
    );

  return (
    <AuthShell step={1} title={L("Fungua akaunti", "Create your account")} subtitle={L("Tutakutumia msimbo kwa SMS.", "We will send you a code by SMS.")}
      footer={!taken && <>{L("Una akaunti?", "Have an account?")} <Link to="/ingia" state={{ from }}>{L("Ingia", "Log in")}</Link></>}>
      <form onSubmit={submitPhone} noValidate className="flex flex-col gap-4">
        <FormError message={errors.form} />
        <AuthField label={L("Jina lako", "Your name")} name="name" autoComplete="name" maxLength={80} autoFocus value={name} onChange={(e) => { setName(e.target.value); setErrors({}); }} error={errors.name} />
        <PhoneInput value={phone} onChange={(e) => { setPhone(e.target.value); setErrors({}); setTaken(false); }} error={errors.phone} />
        {taken ? (
          <div role="alert" className="flex flex-col gap-3 rounded-2xl bg-card p-4">
            <p className="text-[15px] font-semibold">{L("Namba hii tayari ina akaunti.", "This number already has an account.")}</p>
            <Button onClick={() => navigate("/ingia", { state: { from, phone } })}>{L("Ingia", "Log in")}</Button>
          </div>
        ) : <Button type="submit" busy={busy}>{L("Endelea", "Continue")}</Button>}
      </form>
    </AuthShell>
  );
};

export default Signup;
