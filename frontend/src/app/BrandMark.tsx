import { useEffect, useState } from "react";
import { Smartphone } from "lucide-react";
import { cn } from "@/lib/utils";

/** Colours for well-known banks and networks, for a method that has no logo yet. */
const BRANDS: [RegExp, string, string][] = [
  [/crdb/i, "CRDB", "#0a6b3a"], [/nmb/i, "NMB", "#0057a8"], [/nbc/i, "NBC", "#003b7a"],
  [/m-?pesa|vodacom/i, "M-Pesa", "#e60000"], [/tigo|mixx|yas/i, "Mixx", "#0b5fa5"],
  [/airtel/i, "Airtel", "#e40000"], [/halo/i, "Halo", "#f58220"],
];

/** The logo set in Manage, on white so that every logo reads well. Without one, a coloured badge with the short name. */
export const BrandMark = ({ name, kind, logo, size = 40, className }: { name: string; kind?: string; logo?: string | null; size?: number; className?: string }) => {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [logo]);
  const box = { height: size, width: size };
  if (logo && !broken)
    return <img src={logo} alt="" onError={() => setBroken(true)} style={box} className={cn("shrink-0 rounded-xl border border-border bg-white object-contain p-1", className)} />;
  if (kind === "mobile")
    return <span aria-hidden="true" style={box} className={cn("grid shrink-0 place-items-center rounded-xl bg-brand-tint text-brand", className)}><Smartphone style={{ height: size * 0.55, width: size * 0.55 }} strokeWidth={1.7} /></span>;
  const hit = BRANDS.find(([re]) => re.test(name));
  const label = hit?.[1] ?? (name.trim().slice(0, 3).toUpperCase() || "?");
  return (
    <span aria-hidden="true" style={{ ...box, background: hit?.[2] ?? "#1C7442", fontSize: size * (label.length > 4 ? 0.24 : 0.3) }}
      className={cn("grid shrink-0 place-items-center whitespace-nowrap rounded-xl font-extrabold tracking-tight text-white", className)}>{label}</span>
  );
};
