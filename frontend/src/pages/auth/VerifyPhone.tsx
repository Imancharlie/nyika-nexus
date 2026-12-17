import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/app/kit";
import AuthShell from "@/components/auth/AuthShell";
import CodeInput, { Resend } from "@/components/auth/CodeInput";
import { WRONG_CODE, authError, localPhone } from "@/components/auth/errors";
import { useAuth, type AuthPayload, type PendingVerification } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { useL } from "@/lib/l";

/** For accounts opened before codes were in use: they confirm their number at the next login. */
const VerifyPhone = () => {
  const { L } = useL();
  const { user, acceptAuth } = useAuth();
  const navigate = useNavigate();
  const pending = useLocation().state as (PendingVerification & { from?: string }) | null;
  const [code, setCode] = useState("");
  const [until, setUntil] = useState(() => Date.now() + (pending?.resendIn ?? 60) * 1000);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!pending?.phone) return <Navigate to={user ? "/" : "/ingia"} replace />;

  const confirm = async (value: string) => {
    if (value.length !== 6 || busy) return;
    setBusy(true);
    setError("");
    try {
      acceptAuth(await api.post<AuthPayload>("/auth/verify/confirm/", { phone: pending.phone, code: value }, false));
      navigate(pending.from || "/", { replace: true });
    } catch (err) {
      setCode("");
      setError(authError(err, L, L(...WRONG_CODE)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title={L("Thibitisha namba yako", "Confirm your number")} onBack={() => navigate("/ingia")}
      subtitle={<>{L("Tumetuma msimbo kwa SMS kwenda", "We sent a code by SMS to")} <b className="whitespace-nowrap text-ink">{localPhone(pending.phone)}</b></>}>
      <form onSubmit={(e) => { e.preventDefault(); void confirm(code); }} className="flex flex-col gap-4">
        <CodeInput value={code} onChange={(v) => { setCode(v); if (v) setError(""); }} onComplete={confirm} error={!!error} />
        {error && <p role="alert" className="text-[13px] font-semibold text-alert">{error}</p>}
        <Button type="submit" busy={busy} disabled={code.length !== 6}>{L("Thibitisha", "Confirm")}</Button>
        <Resend until={until} onResend={async () => {
          try {
            const r = await api.post<{ resendIn: number }>("/auth/verify/request/", { phone: pending.phone }, false);
            setUntil(Date.now() + r.resendIn * 1000);
          } catch (err) { setError(authError(err, L)); }
        }} />
      </form>
    </AuthShell>
  );
};

export default VerifyPhone;
