import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/app/kit";
import AuthShell, { FormError, PasswordField, PhoneInput } from "@/components/auth/AuthShell";
import CodeInput, { Resend } from "@/components/auth/CodeInput";
import { EASY_PASSWORD, WRONG_CODE, authError, localPhone } from "@/components/auth/errors";
import { useAuth, type AuthPayload } from "@/context/AuthContext";
import { api, ApiError, normalizePhone } from "@/lib/api";
import { useL } from "@/lib/l";

type Sent = { phone: string; until: number; ticket?: string };

/** Phone number, then the code, then the new password typed twice. */
const ForgotPassword = () => {
  const { L } = useL();
  const { acceptAuth } = useAuth();
  const navigate = useNavigate();
  const given = (useLocation().state as { phone?: string } | null)?.phone ?? "";
  const [phone, setPhone] = useState(normalizePhone(given) ? given : "");
  const [sent, setSent] = useState<Sent | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const step = !sent ? 1 : sent.ticket ? 3 : 2;

  const send = async (number: string) => {
    try {
      const r = await api.post<{ phone: string; resendIn: number }>("/auth/password-reset/request/", { phone: number }, false);
      setSent({ phone: r.phone, until: Date.now() + (r.resendIn || 60) * 1000 });
      setErrors({});
      setCode("");
    } catch (err) {
      setErrors({ form: authError(err, L) });
    }
  };

  const submitPhone = async (e: FormEvent) => {
    e.preventDefault();
    const number = normalizePhone(phone);
    if (!number) return setErrors({ phone: L("Weka namba sahihi, mfano 0712 345 678.", "Enter a valid number, e.g. 0712 345 678.") });
    setBusy(true);
    await send(number);
    setBusy(false);
  };

  const submitCode = async (value: string) => {
    if (!sent || busy || value.length !== 6) return;
    setBusy(true);
    setErrors({});
    try {
      const { ticket } = await api.post<{ ticket: string }>("/auth/password-reset/verify/", { phone: sent.phone, code: value }, false);
      setSent({ ...sent, ticket });
    } catch (err) {
      setCode("");
      setErrors({ code: authError(err, L, L(...WRONG_CODE)) });
    } finally {
      setBusy(false);
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!sent?.ticket || busy) return;
    const found: Record<string, string> = {};
    if (password.length < 8) found.password = L("Weka herufi 8 au zaidi.", "Use 8 characters or more.");
    else if (again !== password) found.again = L("Manenosiri hayafanani.", "The passwords do not match.");
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      acceptAuth(await api.post<AuthPayload>("/auth/password-reset/confirm/", { ticket: sent.ticket, password, passwordConfirm: again }, false));
      toast.success(L("Nenosiri jipya limehifadhiwa.", "Your new password is saved."));
      navigate("/", { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.data?.code === "start_again") {
        setSent(null);
        setPassword(""); setAgain("");
        setErrors({ form: L("Muda umeisha. Anza tena na namba yako.", "Time ran out. Start again with your number.") });
      } else setErrors(err instanceof ApiError && err.field("password") ? { password: L(...EASY_PASSWORD) } : { form: authError(err, L) });
    } finally {
      setBusy(false);
    }
  };

  if (step === 1)
    return (
      <AuthShell step={1} title={L("Umesahau nenosiri?", "Forgot your password?")} onBack={() => navigate("/ingia")} subtitle={L("Weka namba yako, tutakutumia msimbo kwa SMS.", "Enter your number and we will send you a code by SMS.")}
        footer={<Link to="/ingia">{L("Rudi kuingia", "Back to log in")}</Link>}>
        <form onSubmit={submitPhone} noValidate className="flex flex-col gap-4">
          <FormError message={errors.form} />
          <PhoneInput autoFocus value={phone} onChange={(e) => { setPhone(e.target.value); setErrors({}); }} error={errors.phone} />
          <Button type="submit" busy={busy}>{L("Tuma msimbo", "Send code")}</Button>
        </form>
      </AuthShell>
    );

  if (step === 2)
    return (
      <AuthShell step={2} title={L("Weka msimbo", "Enter the code")} onBack={() => setSent(null)}
        subtitle={<>{L("Kama namba hii ina akaunti, msimbo umetumwa kwenda", "If this number has an account, a code was sent to")} <b className="whitespace-nowrap text-ink">{localPhone(sent!.phone)}</b></>}>
        <form onSubmit={(e) => { e.preventDefault(); void submitCode(code); }} className="flex flex-col gap-4">
          <FormError message={errors.form} />
          <CodeInput value={code} onChange={(v) => { setCode(v); if (v) setErrors({}); }} onComplete={submitCode} error={!!errors.code} />
          {errors.code && <p role="alert" className="text-[13px] font-semibold text-alert">{errors.code}</p>}
          <Button type="submit" busy={busy} disabled={code.length !== 6}>{L("Thibitisha", "Confirm")}</Button>
          <Resend until={sent!.until} onResend={async () => { await send(sent!.phone); toast.success(L("Msimbo mpya umetumwa.", "A new code was sent.")); }} />
        </form>
      </AuthShell>
    );

  return (
    <AuthShell step={3} title={L("Nenosiri jipya", "New password")} onBack={() => setSent(null)} subtitle={L("Liandike mara mbili ili tuhakikishe.", "Type it twice so we know it is right.")}>
      <form onSubmit={save} noValidate className="flex flex-col gap-4">
        <FormError message={errors.form} />
        <input type="text" name="username" autoComplete="username" value={sent!.phone} readOnly hidden />
        <PasswordField autoFocus label={L("Nenosiri jipya", "New password")} name="password" autoComplete="new-password" value={password} onChange={(e) => { setPassword(e.target.value); setErrors({}); }} error={errors.password} hint={L("Herufi 8 au zaidi.", "8 characters or more.")} />
        <PasswordField label={L("Andika tena", "Type it again")} name="again" autoComplete="new-password" value={again} onChange={(e) => { setAgain(e.target.value); setErrors({}); }} error={errors.again} />
        <Button type="submit" busy={busy} className="mt-2">{L("Hifadhi na uendelee", "Save and continue")}</Button>
      </form>
    </AuthShell>
  );
};

export default ForgotPassword;
