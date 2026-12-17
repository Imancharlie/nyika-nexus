import Dots from "./Dots";
import { useState, type FormEvent, type ReactNode } from "react";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { Field, fieldClass } from "@/app/kit";
import { useL } from "@/lib/l";
import { Reveal } from "./Reveal";
import { prettyPhone } from "@/lib/api";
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

/** The form writes a WhatsApp message. The visitor sees it and sends it, so nothing is stored here. */
const Contact = ({ site, phone }: { site?: Site; phone: string }) => {
  const { L } = useL();
  const [f, setF] = useState({ name: "", phone: "", message: "" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const send = (e: FormEvent) => {
    e.preventDefault();
    const text = [L("Habari Agrimika.", "Hello Agrimika."), `${L("Jina", "Name")}: ${f.name}`, f.phone && `${L("Simu", "Phone")}: ${f.phone}`, f.message].filter(Boolean).join("\n");
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  };
  const hours = site && L(site.numbers.hours, site.numbers.hoursEn || site.numbers.hours);

  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
      <Reveal from="left"><form onSubmit={send} className="relative isolate flex flex-col gap-4 overflow-hidden rounded-[28px] bg-card p-[clamp(22px,3vw,40px)]">
        <Dots />
        <h3 className="text-[24px] font-medium tracking-tight">{L("Tuandikie ujumbe", "Send us a message")}</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={L("Jina lako", "Your name")}><input required autoComplete="name" maxLength={80} className={fieldClass} value={f.name} onChange={set("name")} /></Field>
          <Field label={L("Namba ya simu", "Phone number")}><input type="tel" inputMode="tel" autoComplete="tel" maxLength={20} className={fieldClass} value={f.phone} onChange={set("phone")} placeholder="0712 345 678" /></Field>
        </div>
        <Field label={L("Ujumbe wako", "Your message")}><textarea required rows={4} maxLength={600} className={`${fieldClass} py-3`} value={f.message} onChange={set("message")} /></Field>
        <button type="submit" className="min-h-14 rounded-2xl bg-brand px-6 text-[17px] font-bold text-white transition-colors hover:bg-brand-deep">{L("Tuma kwa WhatsApp", "Send on WhatsApp")}</button>
        <p className="text-[12.5px] text-muted-foreground">{L("Ujumbe unafunguka kwenye WhatsApp, kisha unautuma.", "The message opens in WhatsApp, then you send it.")}</p>
      </form></Reveal>
      <Reveal from="right" className="flex flex-col gap-3">
        <Line href={`tel:+${phone}`} icon={<Phone strokeWidth={1.7} />} sub={L("Piga simu", "Call us")} title={<span className="tabular-nums">{prettyPhone(`+${phone}`)}</span>} />
        <Line href={`https://wa.me/${phone}`} external icon={<MessageCircle strokeWidth={1.7} />} sub="WhatsApp" title={L("Tuandikie moja kwa moja", "Message us directly")} />
        <Line href={`mailto:${COMPANY.email}`} icon={<Mail strokeWidth={1.7} />} sub={L("Barua pepe", "Email")} title={COMPANY.email} />
        {hours && <Line icon={<Clock strokeWidth={1.7} />} sub={L("Saa za ofisi", "Office hours")} title={hours} />}
        <Line href={COMPANY.directions} external icon={<MapPin strokeWidth={1.7} />} sub={L("Ofisi", "Office")} title={COMPANY.address.slice(1, 3).join(", ")} />
      </Reveal>
    </div>
  );
};
export default Contact;
