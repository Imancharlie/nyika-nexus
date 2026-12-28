import Dots from "./Dots";
import { useState, type FormEvent, type ReactNode } from "react";
import { Check, Clock, Mail, MessageCircle, Phone } from "lucide-react";
import { Field, fieldClass } from "@/app/kit";
import { useL } from "@/lib/l";
import { Reveal } from "./Reveal";
import { ApiError, api, prettyPhone } from "@/lib/api";
import type { Site } from "@/types";
import { COMPANY } from "./company";

const Line = ({ href, icon, title, sub, external }: { href?: string; icon: ReactNode; title: ReactNode; sub: ReactNode; external?: boolean }) => {
  const inner = (
    <>
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-tint text-brand [&>svg]:h-[22px] [&>svg]:w-[22px]">{icon}</span>
      <span className="min-w-0"><span className="block text-[13px] text-muted-foreground">{sub}</span><span className="block break-words text-[17px] font-semibold leading-snug">{title}</span></span>
    </>
  );
  const cls = "flex min-h-[72px] items-center gap-4 rounded-[20px] bg-card p-4 transition-colors";
  return href ? <a href={href} {...(external ? { target: "_blank", rel: "noreferrer" } : {})} className={`${cls} hover:bg-brand-tint`}>{inner}</a> : <div className={cls}>{inner}</div>;
};

/** The form sends the message straight to the team by email. WhatsApp stays as a second choice. */
const Contact = ({ site, phone }: { site?: Site; phone: string }) => {
  const { L, lang } = useL();
  const empty = { name: "", phone: "", email: "", message: "", website: "" };
  const [f, setF] = useState(empty);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); setError(""); };
  const text = [L("Habari Agrimika.", "Hello Agrimika."), f.name && `${L("Jina", "Name")}: ${f.name}`, f.phone && `${L("Simu", "Phone")}: ${f.phone}`, f.message].filter(Boolean).join("\n");
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (state === "sending") return;
    if (!f.phone.trim() && !f.email.trim()) return setError(L("Weka namba ya simu au barua pepe ili tuweze kukujibu.", "Add a phone number or email so we can reply."));
    setState("sending");
    setError("");
    try {
      await api.post("/contact/", { ...f, lang }, false);
      setF(empty);
      setState("sent");
    } catch (err) {
      setState("idle");
      const status = err instanceof ApiError ? err.status : 0;
      setError(
        status === 400 ? L("Angalia taarifa ulizoweka, kisha ujaribu tena.", "Please check your details and try again.")
        : status === 429 ? L("Ujumbe umekuwa mwingi. Jaribu baadaye au tuandikie WhatsApp.", "Too many messages. Try later or use WhatsApp.")
        : L("Ujumbe haujatumwa. Jaribu tena au tuandikie WhatsApp.", "Your message was not sent. Try again or use WhatsApp."),
      );
    }
  };
  const hours = site && L(site.numbers.hours, site.numbers.hoursEn || site.numbers.hours);

  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
      <Reveal from="left"><form onSubmit={send} className="relative isolate flex flex-col gap-4 overflow-hidden rounded-[28px] bg-card p-[clamp(22px,3vw,40px)]">
        <Dots />
        <h3 className="text-[22px] font-semibold tracking-tight">{L("Tuandikie ujumbe", "Send us a message")}</h3>
        {state === "sent" ? (
          <div role="status" className="flex flex-1 flex-col items-start justify-center gap-3 py-6">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-brand-tint text-brand"><Check className="h-7 w-7" /></span>
            <p className="text-[20px] font-semibold tracking-tight">{L("Asante, ujumbe wako umetumwa.", "Thank you, your message has been sent.")}</p>
            <p className="text-[15px] text-muted-foreground">{L("Mmoja wa timu yetu atakujibu.", "A member of our team will reply to you.")}</p>
            <button type="button" onClick={() => setState("idle")} className="min-h-12 text-[15px] font-semibold text-brand underline underline-offset-4">{L("Tuma ujumbe mwingine", "Send another message")}</button>
          </div>
        ) : (
          <>
            <Field label={L("Jina lako", "Your name")}><input required autoComplete="name" maxLength={80} className={fieldClass} value={f.name} onChange={set("name")} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={L("Namba ya simu", "Phone number")}><input type="tel" inputMode="tel" autoComplete="tel" maxLength={20} className={fieldClass} value={f.phone} onChange={set("phone")} placeholder="0712 345 678" /></Field>
              <Field label={L("Barua pepe", "Email")}><input type="email" autoComplete="email" maxLength={200} className={fieldClass} value={f.email} onChange={set("email")} /></Field>
            </div>
            <Field label={L("Ujumbe wako", "Your message")}><textarea required rows={4} maxLength={3000} className={`${fieldClass} py-3`} value={f.message} onChange={set("message")} /></Field>
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px" value={f.website} onChange={set("website")} />
            {error && <p role="alert" className="text-[14px] font-semibold text-alert">{error}</p>}
            <button type="submit" disabled={state === "sending"} className="min-h-14 rounded-2xl bg-brand px-6 text-[17px] font-bold text-white transition-colors hover:bg-brand-deep disabled:opacity-60">{state === "sending" ? L("Inatuma...", "Sending...") : L("Tuma ujumbe", "Send message")}</button>
            <a href={`https://wa.me/${phone}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center text-[14.5px] font-semibold text-brand underline-offset-4 hover:underline">{L("Au tuma kwa WhatsApp", "Or send on WhatsApp")}</a>
          </>
        )}
      </form></Reveal>
      <Reveal from="right" className="flex flex-col gap-3">
        <Line href={`tel:+${phone}`} icon={<Phone strokeWidth={1.7} />} sub={L("Piga simu", "Call us")} title={<span className="tabular-nums">{prettyPhone(`+${phone}`)}</span>} />
        <Line href={`https://wa.me/${phone}`} external icon={<MessageCircle strokeWidth={1.7} />} sub="WhatsApp" title={L("Tuandikie moja kwa moja", "Message us directly")} />
        <Line href={`mailto:${COMPANY.email}`} icon={<Mail strokeWidth={1.7} />} sub={L("Barua pepe", "Email")} title={COMPANY.email} />
        {hours && <Line icon={<Clock strokeWidth={1.7} />} sub={L("Saa za ofisi", "Office hours")} title={hours} />}
      </Reveal>
    </div>
  );
};
export default Contact;
