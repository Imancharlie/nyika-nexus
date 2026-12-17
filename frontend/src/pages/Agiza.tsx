import { useMemo, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { usePackage } from "@/hooks/useApi";
import { useCampaigns, useConfig, useFarms, useOrderSteps, usePlan, useSprayProducts } from "@/hooks/useField";
import { ApiError } from "@/lib/api";
import { warn } from "@/lib/warn";
import { acreText, CROPS, isoDay, num, pick, useL, weekday } from "@/lib/l";
import { formatTZS } from "@/lib/utils";
import { Back, Bars, Button, Card, Choice, Chips, Field, Hint, Lines, Load, Note, Stepper, fieldClass } from "@/app/kit";
import { LocationPicker, type Spot } from "@/app/LocationPicker";
import { ProductChoice } from "@/app/ProductCard";
import type { Farm, OrderDraft, OrderPlan, ServicePackage, SprayProduct } from "@/types";

const NEXT_CROPS = CROPS.filter((c) => c.v !== "Mengine");
const MAP_WANTS = [
  { v: "edge", sw: "Mipaka na ekari halisi", en: "True borders and acres" },
  { v: "slope", sw: "Miteremko", en: "Slopes" },
  { v: "water", sw: "Mahali maji yanapokusanyika", en: "Where water collects" },
  { v: "health", sw: "Afya ya mazao", en: "Crop health" },
];
const SIGNS = [
  { v: "holes", sw: "Mashimo kwenye majani", en: "Holes in leaves" },
  { v: "spots", sw: "Madoa kwenye majani", en: "Spots on leaves" },
  { v: "yellow", sw: "Majani ya njano", en: "Yellow leaves" },
  { v: "weeds", sw: "Magugu mengi", en: "Many weeds" },
  { v: "other", sw: "Kingine", en: "Something else" },
];

type Money = ({ amount: number | null } | undefined);
const amount = (m: Money, L: (a: string, b: string) => string) => (m?.amount == null ? L("Tunathibitisha", "We confirm") : m.amount === 0 ? L("Bure", "Free") : formatTZS(m.amount));

export const PriceCard = ({ plan, pkg }: { plan: OrderPlan; pkg: ServicePackage }) => {
  const { L } = useL();
  const l = plan.lines;
  const why = l.transport.why;
  return (
    <Card className="flex flex-col gap-3">
      <Lines rows={[
        { k: pkg.kind === "map" ? L("Droni na rubani", "Drone and pilot") : pkg.kind === "soil" ? L("Kipimo cha udongo", "Soil test") : L("Droni na rubani", "Drone and pilot"), s: l.work.rate ? `${num(l.work.quantity)} × ${num(l.work.rate)}` : undefined, v: amount(l.work, L) },
        ...(l.product ? [{ k: L("Bidhaa", "Product"), s: l.product.rate ? `${num(l.product.quantity)} × ${num(l.product.rate)}` : undefined, v: amount(l.product, L) }] : []),
        { k: L("Usafiri", "Transport"), s: why === "campaign" ? L("Kampeni", "Campaign") : why === "shared" ? L("Safari ya pamoja", "Shared trip") : undefined, v: amount(l.transport, L) },
      ]} />
      <div className="flex items-baseline justify-between border-t border-border pt-3">
        <span className="font-semibold">{plan.complete ? L("Jumla", "Total") : L("Jumla ya sasa", "Total so far")}</span>
        <span className="text-2xl font-bold tabular-nums">{formatTZS(plan.total)}</span>
      </div>
      <Hint>{plan.complete ? L("Hulipi sasa. Tunathibitisha siku kwanza.", "You pay later. We confirm the day first.") : L("Tunakupa bei kamili kabla hujalipa.", "You get the full price before you pay.")}</Hint>
    </Card>
  );
};

const Agiza = () => {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { L, lang, day } = useL();
  const navigate = useNavigate();
  const pkgQ = usePackage(id);
  const campaigns = useCampaigns();
  const farms = useFarms();
  const { data: config } = useConfig();
  const steps = useOrderSteps();
  const [step, setStep] = useState(1);

  const [farmId, setFarmId] = useState<number | "new" | null>(null);
  const [spot, setSpot] = useState<Spot>({ place: "", lat: null, lng: null });
  const [acres, setAcres] = useState(1);
  const [crop, setCrop] = useState("");
  const [productId, setProductId] = useState<number | null>(null);
  const [other, setOther] = useState("");
  const [helping, setHelping] = useState(false);
  const [sign, setSign] = useState("");
  const [bring, setBring] = useState<"agrimika" | "have" | "buy">("agrimika");
  const [wants, setWants] = useState<string[]>(["edge"]);
  const [test, setTest] = useState<"basic" | "full">("basic");
  const [samples, setSamples] = useState(1);
  const [nextCrop, setNextCrop] = useState("");
  const [mode, setMode] = useState<"own" | "join" | "new">("own");
  const [groupId, setGroupId] = useState<number | null>(null);
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");

  const pkg = pkgQ.data;
  const farm: Farm | undefined = typeof farmId === "number" ? farms.data?.find((f) => f.id === farmId) : undefined;
  const asked = campaigns.data?.find((c) => c.id === params.get("kampeni"));
  const ownDay = acres >= (config?.ownDayAcres ?? 10);

  const draft: OrderDraft | null = useMemo(() => pkg && {
    packageId: pkg.id, farmId: farm?.id ?? null, farmLocation: farm ? undefined : spot.place, lat: farm?.lat ?? spot.lat, lng: farm?.lng ?? spot.lng,
    acres, cropType: crop, productId: productId ?? undefined, productText: other, needsAdvice: helping, bring, wants, test: pkg.kind === "soil" ? test : undefined,
    samples: pkg.kind === "soil" ? samples : undefined, nextCrop, campaignId: asked?.id ?? null, tripMode: ownDay ? "own" : mode,
    groupId: !ownDay && mode === "join" ? groupId : null, preferredDate: date || undefined, notes,
  }, [pkg, farm, spot, acres, crop, productId, other, helping, bring, wants, test, samples, nextCrop, asked, ownDay, mode, groupId, date, notes]);

  const planOn = !!draft && (!!farm || !!spot.place.trim() || spot.lat != null) && step >= 3;
  const plan = usePlan(draft ?? ({} as OrderDraft), planOn);
  const live = plan.data?.campaign ?? null;
  const groups = plan.data?.groups ?? [];
  const spray = pkg?.kind === "spray";
  const products = useSprayProducts(spray ? pkg?.use || "pest" : undefined);
  const shown = (products.data ?? []).filter((p) => !crop || p.crops.length === 0 || p.crops.includes(crop));

  if (!id) return <Navigate to="/huduma" replace />;

  const pickFarm = (f: Farm) => { setFarmId(f.id); setAcres(f.acres); setCrop((c) => c || f.crops[0] || ""); };
  const today = isoDay(new Date());
  const placeOk = !!farm || !!spot.place.trim() || spot.lat != null;

  const stop = (text: string, enText: string) => { warn(L("Kuna kitu kimekosekana", "Something is missing"), L(text, enText)); };

  const next = () => {
    if (step === 1) {
      if (!placeOk) return stop("Tuambie shamba liko wapi. Andika jina la kijiji au eneo, au gusa ramani.", "Tell us where the farm is. Type a village or place, or tap the map.");
      if (spray && !crop) return stop("Chagua zao litakalopuliziwa.", "Choose the crop to be sprayed.");
    }
    if (step === 2 && spray && bring === "agrimika" && !productId && !other.trim() && !helping) return stop("Chagua cha kupulizia, andika jina lake, au chagua kwamba mtaalamu wetu akuchagulie.", "Choose what to spray, type its name, or let our expert choose for you.");
    if (step === 3 && !date && !(mode === "join" && groupId)) return stop("Chagua siku unayotaka tuje, au chagua safari ya kikundi.", "Pick the day you want us to come, or join a group trip.");
    setStep(step + 1);
    window.scrollTo(0, 0);
  };

  const send = () => {
    if (!draft) return;
    steps.create.mutate({ ...draft, preferredDate: date || undefined }, {
      onSuccess: (o) => { toast.success(L("Ombi limetumwa.", "Request sent.")); navigate(`/oda/${o.pk}`, { replace: true, state: { fresh: true } }); },
      onError: (e) => warn(L("Ombi halijatumwa", "Request not sent"), e instanceof ApiError ? e.message : L("Hatukuweza kutuma. Jaribu tena.", "We could not send it. Try again.")),
    });
  };

  const shareGroup = (placeName: string, d: string) => {
    const text = L(`Karibu tushiriki safari ya droni ya Agrimika, ${placeName}, ${day(d)}.`, `Join me on an Agrimika drone trip, ${placeName}, ${day(d)}.`);
    if (navigator.share) void navigator.share({ text, url: location.origin }).catch(() => undefined);
    else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  };

  const heading = [L("Shamba lako", "Your farm"), spray ? L("Cha kupulizia", "What to spray") : pkg?.kind === "map" ? L("Unachotaka kujua", "What you want to know") : L("Kipimo", "The test"), L("Siku", "The day"), L("Bei na kutuma", "Price and send")][step - 1];

  return (
    <>
      <Back to="/huduma" title={pkg ? L(pkg.name, pkg.nameEn || pkg.name) : ""} onClick={step > 1 ? () => setStep(step - 1) : undefined} />
      <Load q={pkgQ}>{() => null}</Load>
      {pkg && (
        <>
          <Bars total={4} done={step} />
          <h2 className="mt-1 text-[26px] font-medium tracking-tight">{heading}</h2>
          {asked && <Note tone="good">{L(`Kampeni ya ${asked.name}: usafiri ni bure siku zake.`, `${asked.name} campaign: transport is free on its days.`)}</Note>}

          {step === 1 && (
            <div className="flex flex-col gap-4">
              {(farms.data?.length ?? 0) > 0 && (
                <div className="flex flex-col gap-2">
                  {farms.data!.map((f) => (
                    <Choice key={f.id} on={farmId === f.id} onClick={() => pickFarm(f)} title={f.name} sub={`${acreText(f.acres, lang)}${f.place ? `, ${f.place}` : ""}`} />
                  ))}
                  <Choice on={farmId === "new"} onClick={() => { setFarmId("new"); setSpot({ place: "", lat: null, lng: null }); }} title={L("Shamba lingine", "Another farm")} />
                </div>
              )}
              {(farmId === null && !farms.data?.length || farmId === "new") && <LocationPicker value={spot} onChange={setSpot} />}
              <Stepper value={acres} onChange={setAcres} min={0.5} step={0.5} word={L("ekari", "acres")} label={L("Ekari ngapi?", "How many acres?")} />
              <Hint className="-mt-2">{L("Kadirio linatosha.", "An estimate is fine.")}</Hint>
              {spray && (
                <div className="flex flex-col gap-2">
                  <h3 className="text-[17px] font-semibold">{L("Zao gani?", "Which crop?")}</h3>
                  <Chips label={L("Zao", "Crop")} value={crop} onChange={setCrop} options={CROPS.map((c) => ({ v: c.v, label: pick(CROPS, c.v, lang) }))} />
                </div>
              )}
            </div>
          )}

          {step === 2 && spray && (
            <div className="flex flex-col gap-3">
              <h3 className="text-[17px] font-semibold">{L("Tuilete bidhaa?", "Should we bring the product?")}</h3>
              <div className="flex flex-col gap-2">
                <Choice on={bring === "agrimika"} onClick={() => setBring("agrimika")} title={L("Ndiyo, mleteni", "Yes, bring it")} sub={L("Bei ya bidhaa inaongezwa.", "Product price is added.")} />
                <Choice on={bring === "have"} onClick={() => setBring("have")} title={L("Hapana, ninayo", "No, I have it")} sub={L("Iache kwenye chupa yenye lebo.", "Keep it in its labelled bottle.")} />
                <Choice on={bring === "buy"} onClick={() => setBring("buy")} title={L("Nitainunua mwenyewe", "I will buy it myself")} />
              </div>
              {bring !== "agrimika" ? (
                <Field label={L("Bidhaa ni ipi? (si lazima)", "Which product? (optional)")} hint={L("Tunaweza kuchagua kipimo sahihi.", "Helps us plan the right dose.")}>
                  <input className={fieldClass} value={other} onChange={(e) => { setOther(e.target.value); setProductId(null); setHelping(false); }} placeholder={L("Jina lililo kwenye chupa au mfuko", "Name on the bottle or bag")} />
                </Field>
              ) : (
                <>
                  <h3 className="mt-2 text-[17px] font-semibold">{L("Cha kupulizia", "What to spray")}</h3>
                  {!helping && (
                    <>
                      <Load q={products}>
                        {() => shown.length === 0 ? <Note>{L("Bado hatujaorodhesha bidhaa hapa.", "No products listed here yet.")}</Note> : (
                          <div className="flex flex-col gap-2">
                            {shown.map((p: SprayProduct) => (
                              <ProductChoice key={p.id} image={p.image} name={p.name} on={productId === p.id} onClick={() => { setProductId(p.id); setOther(""); }}
                                sub={`${L(p.treats, p.treatsEn || p.treats)}${p.waitDays ? `. ${L(`Siku ${p.waitDays} kabla ya kuvuna`, `${p.waitDays} days before harvest`)}` : ""}`}
                                end={p.price ? <>{formatTZS(p.price)} <span className="text-[12px] font-medium text-muted-foreground">{L("kwa ekari", "per acre")}</span></> : undefined} />
                            ))}
                          </div>
                        )}
                      </Load>
                      <Field label={L("Haipo kwenye orodha?", "Not in the list?")}>
                        <input className={fieldClass} value={other} onChange={(e) => { setOther(e.target.value); if (e.target.value) setProductId(null); }} placeholder={L("Jina lililo kwenye chupa au mfuko", "Name on the bottle or bag")} />
                      </Field>
                    </>
                  )}
                  <Choice on={helping} onClick={() => { setHelping(!helping); setProductId(null); setOther(""); }} title={L("Mtaalamu wetu atakuchagulia", "Our expert will choose")} sub={L("Tunakupigia kabla hujalipa.", "We call you before you pay.")} />
                  {helping && (
                    <div className="flex flex-col gap-2">
                      <h3 className="text-[15px] font-semibold">{L("Unaona nini kwenye mazao?", "What do you see?")}</h3>
                      <Chips label={L("Dalili", "Signs")} value={sign} onChange={(v) => { setSign(v); setNotes(SIGNS.find((s) => s.v === v)?.sw ?? ""); }} options={SIGNS.map((s) => ({ v: s.v, label: L(s.sw, s.en) }))} />
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {step === 2 && pkg.kind === "map" && (
            <div className="flex flex-col gap-2">
              {MAP_WANTS.map((w) => (
                <Choice key={w.v} multi on={wants.includes(w.v)} onClick={() => setWants((c) => c.includes(w.v) ? c.filter((x) => x !== w.v) : [...c, w.v])} title={L(w.sw, w.en)} />
              ))}
            </div>
          )}

          {step === 2 && pkg.kind === "soil" && (
            <div className="flex flex-col gap-3">
              <Choice on={test === "basic"} onClick={() => setTest("basic")} title={L("Kipimo cha msingi", "Basic test")} sub="pH, N, P, K" end={config?.soilBasic ? formatTZS(config.soilBasic) : undefined} />
              <Choice on={test === "full"} onClick={() => setTest("full")} title={L("Kipimo kamili", "Full test")} sub={L("Pamoja na viini vidogo", "Plus micronutrients")} end={config?.soilFull ? formatTZS(config.soilFull) : undefined} />
                            <Stepper value={samples} onChange={setSamples} max={50} word={L("sampuli", "samples")} label={L("Sampuli ngapi?", "How many samples?")} />
              <h3 className="mt-1 text-[17px] font-semibold">{L("Utapanda nini baadaye?", "What will you plant next?")}</h3>
              <Chips label={L("Zao lijalo", "Next crop")} value={nextCrop} onChange={(v) => setNextCrop(nextCrop === v ? "" : v)} options={NEXT_CROPS.map((c) => ({ v: c.v, label: pick(CROPS, c.v, lang) }))} />
              <Hint>{L("Ruka kama bado hujaamua.", "Skip if you have not decided.")}</Hint>
            </div>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-3">
              {ownDay ? (
                <Hint>{L(`Kuanzia ekari ${config?.ownDayAcres ?? 10}, unachagua siku yako.`, `From ${config?.ownDayAcres ?? 10} acres, you pick your own day.`)}</Hint>
              ) : (
                <>
                  <Hint>{L(`Chini ya ekari ${config?.ownDayAcres ?? 10}, unaweza kushiriki safari na majirani.`, `Under ${config?.ownDayAcres ?? 10} acres you can share a trip with neighbours.`)}</Hint>
                  {plan.isLoading && <Hint>{L("Tunatafuta safari karibu nawe…", "Looking for trips near you…")}</Hint>}
                  {groups.map((g) => (
                    <Choice key={g.id} on={mode === "join" && groupId === g.id} onClick={() => { setMode("join"); setGroupId(g.id); setDate(g.day); }}
                      title={`${weekday(g.day, lang)} ${day(g.day)}`} sub={`${g.place}${g.km != null ? `, km ${g.km}` : ""}. ${L(`Ekari ${num(g.acres)} kati ya ${g.goalAcres}`, `${num(g.acres)} of ${g.goalAcres} acres`)}`}>
                      <div className="px-3.5 pb-3.5"><Bars total={Math.max(1, Math.round(g.goalAcres / 4))} done={Math.round(g.acres / 4)} /></div>
                    </Choice>
                  ))}
                  {plan.data && groups.length === 0 && <Note>{L("Bado hakuna safari karibu nawe. Anzisha kikundi, au tuje kwako tu.", "No trip near you yet. Start a group, or we come just for you.")}</Note>}
                  <Choice on={mode === "new"} onClick={() => { setMode("new"); setGroupId(null); setDate(""); }} title={L("Anzisha kikundi", "Start a group")} sub={L("Chagua siku, kisha alika majirani.", "Pick a day, then invite neighbours.")} />
                  <Choice on={mode === "own"} onClick={() => { setMode("own"); setGroupId(null); setDate(""); }} title={L("Tuje kwangu tu", "Come just to me")} sub={L("Usafiri unalipiwa.", "Transport is charged.")} />
                </>
              )}
              {(ownDay || mode !== "join") && (
                <Field label={L("Siku unayotaka", "Day you want")} hint={L("Tunathibitisha au kupendekeza nyingine.", "We confirm or suggest another.")}>
                  <input type="date" min={today} className={fieldClass} value={date} onChange={(e) => setDate(e.target.value)} />
                </Field>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="flex flex-col gap-3">
              <Card>
                <Lines rows={[
                  { k: L("Shamba", "Farm"), v: farm?.name ?? (spot.place || L("Kwenye ramani", "On the map")) },
                  { k: L("Ekari", "Acres"), v: num(acres) },
                  ...(crop ? [{ k: L("Zao", "Crop"), v: pick(CROPS, crop, lang) }] : []),
                  ...(spray ? [{ k: L("Bidhaa", "Product"), v: shown.find((p) => p.id === productId)?.name || other || (bring !== "agrimika" ? L("Mteja analeta", "You bring it") : L("Mtaalamu atachagua", "Expert will choose")) }] : []),
                  { k: L("Siku", "Day"), v: day(date || groups.find((g) => g.id === groupId)?.day) },
                ]} />
              </Card>
              {plan.data ? <PriceCard plan={plan.data} pkg={pkg} /> : <Hint>{L("Inahesabu…", "Working it out…")}</Hint>}
              {mode === "new" && date && <Button look="soft" small className="self-start" onClick={() => shareGroup(spot.place || farm?.place || "", date)}><Share2 className="h-5 w-5" /> {L("Alika majirani", "Invite neighbours")}</Button>}
              <Field label={L("Kuna jambo tunapaswa kujua?", "Anything we should know?")}>
                <textarea rows={2} className={`${fieldClass} py-3`} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>
            </div>
          )}

          <div className="sticky bottom-[calc(70px+env(safe-area-inset-bottom))] z-10 -mx-4 flex items-center gap-3 bg-background/95 px-4 py-3 backdrop-blur md:bottom-0">
            {step >= 3 && plan.data && <span className="min-w-0 flex-1 text-lg font-bold tabular-nums">{formatTZS(plan.data.total)}</span>}
            {step < 4 ? <Button className="flex-1" onClick={next}>{L("Endelea", "Continue")}</Button>
              : <Button className="flex-1" busy={steps.create.isPending} onClick={send}>{L("Tuma ombi", "Send request")}</Button>}
          </div>
        </>
      )}
    </>
  );
};

export default Agiza;
