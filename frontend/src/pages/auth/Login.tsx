import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/app/kit";
import AuthShell, { AuthField, FormError, PasswordField } from "@/components/auth/AuthShell";
import { authError } from "@/components/auth/errors";
import { useAuth, type AuthPayload } from "@/context/AuthContext";
import { api, ApiError } from "@/lib/api";
import { useL } from "@/lib/l";

const Login = () => {
  const { L } = useL();
  const { acceptAuth } = useAuth();
  const navigate = useNavigate();
  const state = useLocation().state as { from?: string; phone?: string } | null;
  const from = state?.from;
  const [identifier, setIdentifier] = useState(state?.phone ?? "");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ identifier?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    if (!identifier.trim()) found.identifier = L("Weka jina au namba yako ya simu.", "Enter your name or phone number.");
    if (!password) found.password = L("Weka nenosiri.", "Enter your password.");
    setErrors(found);
    if (Object.keys(found).length || busy) return;
    setBusy(true);
    try {
      acceptAuth(await api.post<AuthPayload>("/auth/login/", { identifier: identifier.trim(), password }, false));
      navigate(from && from !== "/ingia" ? from : "/", { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.data?.code === "phone_unverified") return navigate("/thibitisha", { state: { ...err.data, from } });
      if (err instanceof ApiError && err.data?.code === "use_phone")
        return setErrors({ identifier: L("Watu wengi wana jina hili. Tumia namba yako ya simu.", "Several people have this name. Use your phone number.") });
      setErrors({
        form: err instanceof ApiError && err.status === 403
          ? L("Akaunti hii imesimamishwa. Wasiliana nasi.", "This account is suspended. Contact us.")
          : authError(err, L, L("Jina, namba au nenosiri si sahihi.", "Wrong name, number or password.")),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title={L("Karibu tena", "Welcome back")}
      footer={<>{L("Huna akaunti?", "No account?")} <Link to="/jisajili" state={{ from }}>{L("Jisajili", "Sign up")}</Link></>}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <FormError message={errors.form} />
        <AuthField label={L("Jina au namba ya simu", "Name or phone number")} name="identifier" type="text" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder={L("Juma Hassan au 0712 345 678", "Juma Hassan or 0712 345 678")} value={identifier} onChange={(e) => { setIdentifier(e.target.value); setErrors({}); }} error={errors.identifier} />
        <PasswordField label={L("Nenosiri", "Password")} name="password" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setErrors({}); }} error={errors.password} />
        <Link to="/sahau-nenosiri" state={{ phone: identifier }} className="-my-2 ml-auto flex min-h-11 items-center text-[14px] font-bold text-brand">{L("Umesahau nenosiri?", "Forgot password?")}</Link>
        <Button type="submit" busy={busy}>{L("Ingia", "Log in")}</Button>
      </form>
    </AuthShell>
  );
};

export default Login;
