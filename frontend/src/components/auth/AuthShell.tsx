import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { Bars, fieldClass } from "@/app/kit";
import { useLanguage } from "@/i18n/LanguageContext";
import { useL } from "@/lib/l";
import { cn } from "@/lib/utils";

type ShellProps = {
  title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode;
  /** Shows "1 / 3" progress. */
  step?: number; steps?: number;
  onBack?: () => void;
};

/** One quiet page for every sign-in and sign-up screen; a photo joins it on computers. */
const AuthShell = ({ title, subtitle, children, footer, step, steps = 3, onBack }: ShellProps) => {
  const { L, lang } = useL();
  const { setLang } = useLanguage();
  const other = lang === "sw" ? "en" : "sw";
  const back = "-ml-3 grid h-12 w-12 shrink-0 place-items-center rounded-full hover:bg-card";
  return (
    <div className="min-h-[100dvh] bg-background text-ink lg:grid lg:grid-cols-2">
      <aside aria-hidden="true" className="sticky top-0 hidden h-[100dvh] p-4 lg:block">
        <div className="relative h-full overflow-hidden rounded-[28px]">
          <img src="/photos/drone.webp" alt="" className="h-full w-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-10 pt-40 text-[40px] font-medium leading-[1.08] tracking-[-.04em] text-white">
            {L("Mazao yenye afya, kwa nguvu ya droni.", "Healthy crops, powered by drones.")}
          </div>
        </div>
      </aside>

      <div className="flex min-h-[100dvh] flex-col">
        <header className="flex h-[76px] items-center gap-1 px-5 pt-[env(safe-area-inset-top)] sm:px-8">
          {onBack
            ? <button type="button" onClick={onBack} aria-label={L("Rudi", "Back")} className={back}><ArrowLeft className="h-[22px] w-[22px]" /></button>
            : <Link to="/" aria-label={L("Rudi mwanzo", "Back to home")} className={back}><ArrowLeft className="h-[22px] w-[22px]" /></Link>}
          <span className="flex items-center gap-2 text-[19px] font-bold tracking-tight"><img src="/brand/mark-color.png" alt="" className="h-7 w-auto" />Agrimika</span>
          <button type="button" lang={other} onClick={() => setLang(other)} aria-label={other === "en" ? "Switch to English" : "Badili kwa Kiswahili"} className="-mr-2 ml-auto min-h-12 min-w-12 text-sm font-bold text-brand">{other.toUpperCase()}</button>
        </header>

        <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-4 sm:pt-10 lg:justify-center lg:pb-24 lg:pt-0">
          {step && (
            <div className="mb-7 flex flex-col gap-2">
              <Bars total={steps} done={step} />
              <span className="text-[12.5px] text-muted-foreground">{L(`Hatua ${step} kati ya ${steps}`, `Step ${step} of ${steps}`)}</span>
            </div>
          )}
          <h1 className="text-[32px] font-medium leading-[1.1] tracking-[-.035em]">{title}</h1>
          {subtitle && <p className="mt-2 text-[14px] leading-snug text-muted-foreground">{subtitle}</p>}
          <div className="mt-7">{children}</div>
          {footer && <div className="mt-7 text-center text-[14px] text-muted-foreground [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:font-bold [&_a]:text-brand">{footer}</div>}
        </main>
      </div>
    </div>
  );
};

export default AuthShell;

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string; end?: ReactNode };

export const AuthField = ({ label, error, hint, end, id, className, ...props }: FieldProps) => {
  const inputId = id ?? props.name;
  const note = error || hint ? `${inputId}-note` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-[15px] font-semibold">{label}</label>
      <div className="relative">
        <input id={inputId} aria-invalid={error ? true : undefined} aria-describedby={note} className={cn(fieldClass, "min-h-[56px]", error && "border-alert", className)} {...props} />
        {end}
      </div>
      {note && <p id={note} role={error ? "alert" : undefined} className={error ? "text-[13px] font-semibold text-alert" : "text-[12.5px] leading-snug text-muted-foreground"}>{error || hint}</p>}
    </div>
  );
};

export const PhoneInput = (props: Omit<FieldProps, "type" | "end" | "label">) => {
  const { L } = useL();
  return (
    <AuthField label={L("Namba ya simu", "Phone number")} name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0712 345 678"
      {...props} className="min-h-[64px] text-[22px] font-semibold tracking-wide placeholder:font-normal" />
  );
};

export const PasswordField = (props: Omit<FieldProps, "type" | "end">) => {
  const [show, setShow] = useState(false);
  const { L } = useL();
  return (
    <AuthField
      {...props}
      type={show ? "text" : "password"}
      className="pr-14"
      end={
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? L("Ficha nenosiri", "Hide password") : L("Onyesha nenosiri", "Show password")} className="absolute right-1 top-1 grid h-12 w-12 place-items-center rounded-xl text-muted-foreground">
          {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      }
    />
  );
};

export const FormError = ({ message }: { message?: string | null }) =>
  message ? <div role="alert" className="rounded-2xl bg-alert-tint px-4 py-3 text-[14px] font-semibold text-alert">{message}</div> : null;
