import { useEffect, useRef, useState } from "react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { useL } from "@/lib/l";

type Props = { value: string; onChange: (value: string) => void; onComplete?: (value: string) => void; error?: boolean; disabled?: boolean };

/** On Android, Chrome can hand over the code from the SMS after one tap. iPhone offers it above the keyboard. */
const useSmsCode = (onCode: (code: string) => void) => {
  const latest = useRef(onCode);
  latest.current = onCode;
  useEffect(() => {
    if (!("OTPCredential" in window)) return;
    const stop = new AbortController();
    navigator.credentials
      .get({ otp: { transport: ["sms"] }, signal: stop.signal } as CredentialRequestOptions)
      .then((found) => {
        const code = (found as unknown as { code?: string } | null)?.code;
        if (code) latest.current(code);
      })
      .catch(() => undefined); // Declined or not available: the person types the code.
    return () => stop.abort();
  }, []);
};

const CodeInput = ({ value, onChange, onComplete, error, disabled }: Props) => {
  const { L } = useL();
  useSmsCode((code) => { onChange(code); onComplete?.(code); });
  return (
    <InputOTP
      maxLength={6}
      value={value}
      onChange={onChange}
      onComplete={onComplete}
      disabled={disabled}
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="^[0-9]*$"
      aria-label={L("Msimbo wa tarakimu 6", "6-digit code")}
      aria-invalid={error || undefined}
      pasteTransformer={(text) => text.replace(/\D/g, "")}
      autoFocus
      containerClassName="w-full"
    >
      <InputOTPGroup className="w-full gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <InputOTPSlot
            key={i}
            index={i}
            className={`h-16 w-full min-w-0 flex-1 rounded-2xl border bg-card text-[26px] font-semibold first:rounded-2xl last:rounded-2xl ${error ? "border-alert" : "border-input"}`}
          />
        ))}
      </InputOTPGroup>
    </InputOTP>
  );
};

export default CodeInput;

/** Counts down to the moment another SMS may be sent. `until` is a time in milliseconds. */
export const Resend = ({ until, onResend }: { until: number; onResend: () => Promise<void> }) => {
  const { L } = useL();
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [until]);
  return (
    <p className="flex min-h-11 items-center justify-center text-[14px] text-muted-foreground">
      {left > 0
        ? <span>{L("Hujapata SMS? Tuma tena baada ya", "No SMS? Send again in")} <span className="tabular-nums">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span></span>
        : <button type="button" disabled={busy} onClick={async () => { setBusy(true); await onResend().finally(() => setBusy(false)); }} className="min-h-11 font-bold text-brand disabled:opacity-50">{L("Tuma msimbo tena", "Send the code again")}</button>}
    </p>
  );
};
