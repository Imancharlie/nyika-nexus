import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Pencil, Plus } from "lucide-react";
import { useFarmActions, useFarms } from "@/hooks/useField";
import { acreText, CROPS, num, pick, useL } from "@/lib/l";
import { ButtonLink, Card, Chips, H2, Lines, Load, Note, Title } from "@/app/kit";
import { KINDS, ReportRow } from "@/app/reports";
import type { Farm, ReportKind } from "@/types";

/** Draws the measured edge of a farm. Without a measurement, a plain note. */
export const FarmShape = ({ farm }: { farm: Farm }) => {
  const { L } = useL();
  const pts = farm.boundary;
  if (pts.length < 3)
    return (
      <Card className="flex flex-col items-start gap-2">
        <h3 className="text-[17px] font-semibold">{L("Bado haijapimwa", "Not mapped yet")}</h3>
        <p className="text-[12.5px] text-muted-foreground">{L("Ramani inatoa ukubwa halisi na mtiririko wa maji.", "A map gives true size and water flow.")}</p>
        <ButtonLink small look="soft" to="/huduma/ramani-shamba">{L("Agiza ramani", "Order a map")}</ButtonLink>
      </Card>
    );
  const lat = pts.map((p) => p[0]), lng = pts.map((p) => p[1]);
  const [a, b, c, d] = [Math.min(...lat), Math.max(...lat), Math.min(...lng), Math.max(...lng)];
  const w = 320, h = 220, pad = 18, k = Math.min((w - 2 * pad) / (d - c || 1), (h - 2 * pad) / (b - a || 1));
  const path = pts.map(([y, x], i) => `${i ? "L" : "M"}${pad + (x - c) * k} ${h - pad - (y - a) * k}`).join(" ") + "Z";
  return (
    <svg role="img" aria-label={L(`Umbo la ${farm.name}`, `Shape of ${farm.name}`)} viewBox={`0 0 ${w} ${h}`} className="w-full rounded-[18px] bg-brand-deep">
      <path d={path} fill="#3E8A55" stroke="#EAF4E4" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
};

const Shamba = () => {
  const { L, lang, day } = useL();
  const farms = useFarms();
  const [pick_, setPick] = useState<number | null>(null);
  const [kind, setKind] = useState<ReportKind | "all">("all");
  return (
    <>
      <Title>{L("Shamba Langu", "My Farm")}</Title>
      <Load q={farms}>
        {(list) => {
          if (list.length === 0)
            return (
              <Card className="flex flex-col gap-3">
                <h2 className="text-[19px] font-semibold">{L("Ongeza shamba lako", "Add your farm")}</h2>
                <p className="text-[12.5px] text-muted-foreground">{L("Hapa utaona ramani, data na ripoti zako zote.", "Here you will see your map, data and every report.")}</p>
                <ButtonLink to="/shamba/ongeza"><Plus className="h-5 w-5" /> {L("Ongeza shamba", "Add a farm")}</ButtonLink>
              </Card>
            );
          const farm = list.find((f) => f.id === pick_) ?? list[0];
          const reports = farm.reports.filter((r) => kind === "all" || r.kind === kind);
          return (
            <>
              <div className="flex gap-2 overflow-x-auto no-scrollbar">
                {list.map((f) => (
                  <button key={f.id} type="button" aria-pressed={f.id === farm.id} onClick={() => setPick(f.id)} className={`min-h-11 shrink-0 rounded-full px-4 text-[15px] font-semibold ${f.id === farm.id ? "bg-ink text-white" : "bg-card"}`}>{f.name}</button>
                ))}
                <Link to="/shamba/ongeza" className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-card px-4 text-[15px] font-semibold text-brand"><Plus className="h-4 w-4" /> {L("Ongeza", "Add")}</Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {farm.crops.map((c) => <span key={c} className="rounded-full bg-brand-tint px-3 py-1.5 text-[13px] font-semibold text-brand-deep">{pick(CROPS, c, lang)}</span>)}
                <span className="rounded-full bg-card px-3 py-1.5 text-[13px] font-semibold">{acreText(farm.acres, lang)}</span>
              </div>
              <FarmShape farm={farm} />
              <Card className="flex flex-col gap-3">
                <div className="flex items-center justify-between"><h2 className="text-[17px] font-semibold">{L("Taarifa za shamba", "Farm details")}</h2>
                  <Link to={`/shamba/${farm.id}/hariri`} className="flex min-h-11 items-center gap-1.5 text-sm font-bold text-brand"><Pencil className="h-4 w-4" /> {L("Badilisha", "Edit")}</Link></div>
                <Lines rows={[
                  ...(farm.place ? [{ k: L("Mahali", "Place"), v: farm.place }] : []),
                  { k: L("Mbolea", "Fertiliser"), v: farm.fertilisers.map((f) => pick([{ v: "Situmii", en: "None" }, { v: "Samadi", en: "Manure" }, { v: "Mboji", en: "Compost" }], f, lang)).join(", ") || "-" },
                  ...(farm.years ? [{ k: L("Umelima hapa", "Farmed here"), v: farm.years }] : []),
                ]} />
              </Card>
              {farm.stats.length > 0 && (
                <Card className="flex flex-col gap-3">
                  <div><h2 className="text-[17px] font-semibold">{L("Data za ramani", "Map data")}</h2>{farm.mappedOn && <p className="text-[12.5px] text-muted-foreground">{L("Ilipimwa", "Measured")} {day(farm.mappedOn)}</p>}</div>
                  <Lines rows={farm.stats.map((s) => ({ k: s.k, v: s.v }))} />
                </Card>
              )}
              <H2>{L("Data Zangu", "My Data")}</H2>
              <Chips label={L("Aina ya ripoti", "Report type")} wrap={false} value={kind} onChange={setKind} options={[{ v: "all", label: L("Zote", "All") }, ...(Object.keys(KINDS) as ReportKind[]).map((k) => ({ v: k, label: L(KINDS[k][0], KINDS[k][1]) }))]} />
              {reports.length === 0 ? <Note>{L("Bado hakuna ripoti hapa. Zitaonekana baada ya huduma.", "No reports here yet. They appear after a service.")}</Note> : <div className="flex flex-col gap-3">{reports.map((r) => <ReportRow key={r.id} r={r} />)}</div>}
              <ButtonLink look="soft" to="/huduma">{L("Tazama huduma", "See services")}</ButtonLink>
            </>
          );
        }}
      </Load>
    </>
  );
};

export const FarmSetup = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { L, lang } = useL();
  const farms = useFarms();
  const { save, remove } = useFarmActions();
  const editing = id ? farms.data?.find((f) => String(f.id) === id) : undefined;
  // Right after sign-up the farmer may leave the steps and come back later.
  const welcome = useLocation().state as { welcome?: boolean; next?: string } | null;
  const leave = () => navigate(welcome?.next || "/", { replace: true });
  return (
    <>
      <FarmForm key={editing?.id ?? "new"} farm={editing} skip={welcome?.welcome ? leave : undefined} loading={!!id && !farms.data} onDone={() => (welcome?.welcome ? leave() : navigate("/shamba", { replace: true }))} save={save} remove={remove} lang={lang} L={L} />
    </>
  );
};
import { FarmForm } from "@/app/FarmForm";

export default Shamba;
