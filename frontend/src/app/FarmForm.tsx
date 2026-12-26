import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { CROPS, FERTILISERS, pick } from "@/lib/l";
import { Back, Bars, Button, Chips, Field, Note, Stepper, StickyBar, fieldClass } from "./kit";
import { Confirm } from "./Confirm";
import { LocationPicker, type Spot } from "./LocationPicker";
import type { Farm } from "@/types";
import { warn } from "@/lib/warn";

const YEARS = [["Chini ya mwaka 1", "Under 1 year"], ["Miaka 1 hadi 3", "1 to 3 years"], ["Miaka 3 hadi 10", "3 to 10 years"], ["Zaidi ya miaka 10", "Over 10 years"]];

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** A farm that was started and not finished. Kept on this phone so the home page can say "continue". */
export const DRAFT = "agrimika-farm-draft";
type Draft = { step: number; spot: Spot; name: string; acres: number; crops: string[]; other?: string | null; ferts: string[]; years: string };

const OTHER = "Mengine";
/** Crops the farmer typed themselves ("Chai, Ndizi") become separate entries. */
const splitOther = (text: string) => [...new Set(text.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean))];
export const readDraft = (): Draft | null => {
  try { const d = JSON.parse(localStorage.getItem(DRAFT) ?? "null") as Draft | null; return d && d.step >= 1 ? d : null; } catch { return null; }
};

type Props = {
  /** Shown during sign-up: leave the steps for later. */
  skip?: () => void;
  farm?: Farm; loading?: boolean; lang: "sw" | "en"; L: (a: string, b: string) => string; onDone: (saved?: Farm) => void;
  save: ReturnType<typeof import("@/hooks/useField").useFarmActions>["save"];
  remove: ReturnType<typeof import("@/hooks/useField").useFarmActions>["remove"];
};

export const FarmForm = ({ skip, farm, loading, lang, L, onDone, save, remove }: Props) => {
  const [draft] = useState(() => (farm ? null : readDraft()));
  const [step, setStep] = useState(draft?.step ?? 1);
  const [spot, setSpot] = useState<Spot>(draft?.spot ?? { place: farm?.place ?? "", lat: farm?.lat ?? null, lng: farm?.lng ?? null });
  const [name, setName] = useState(draft?.name ?? farm?.name ?? "");
  const [acres, setAcres] = useState(draft?.acres ?? farm?.acres ?? 1);
  const known = (list: string[]) => list.filter((c) => c !== OTHER && CROPS.some((k) => k.v === c));
  const typed = (list: string[]) => list.filter((c) => c !== OTHER && !CROPS.some((k) => k.v === c));
  const startCrops = draft?.crops ?? farm?.crops ?? [];
  const [crops, setCrops] = useState<string[]>(() => known(startCrops));
  /** null = "Mengine" is off; otherwise the text the farmer typed for crops that are not in the list. */
  const [other, setOther] = useState<string | null>(() => draft && "other" in draft ? draft.other ?? null : typed(startCrops).length || startCrops.includes(OTHER) ? typed(startCrops).join(", ") : null);
  const [ferts, setFerts] = useState<string[]>(draft?.ferts ?? farm?.fertilisers ?? []);
  const [years, setYears] = useState(draft?.years ?? farm?.years ?? "");
  const [error, setError] = useState("");
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    if (farm || loading) return;
    const empty = step === 1 && !spot.place && spot.lat == null && !name && !crops.length && other === null && !ferts.length && !years;
    if (empty) localStorage.removeItem(DRAFT);
    else localStorage.setItem(DRAFT, JSON.stringify({ step, spot, name, acres, crops, other, ferts, years } satisfies Draft));
  }, [farm, loading, step, spot, name, acres, crops, other, ferts, years]);
  if (loading) return null;

  const next = () => {
    setError("");
    if (step === 1 && !spot.place.trim() && spot.lat == null) return warn(L("Kuna kitu kimekosekana", "Something is missing"), L("Tuambie shamba liko wapi. Andika jina la kijiji au eneo, au gusa ramani.", "Tell us where the farm is. Type a village or place, or tap the map."), "place");
    if (step === 2 && !name.trim()) return warn(L("Kuna kitu kimekosekana", "Something is missing"), L("Lipe shamba jina, mfano \"Shamba la bondeni\".", "Give the farm a name, for example \"Valley farm\"."), "name");
    const own = other === null ? [] : splitOther(other);
    if (step === 2 && other !== null && own.length === 0) return warn(L("Kuna kitu kimekosekana", "Something is missing"), L("Andika jina la zao lako, au ondoa \"Mengine\".", "Type the name of your crop, or untick \"Other\"."), "other");
    if (step === 2 && crops.length + own.length === 0) return warn(L("Kuna kitu kimekosekana", "Something is missing"), L("Chagua zao moja au zaidi unalolima.", "Choose at least one crop you grow."), "crops");
    if (step < 3) return setStep(step + 1);
    save.mutate({ id: farm?.id, name: name.trim(), place: spot.place.trim(), lat: spot.lat, lng: spot.lng, acres, crops: [...crops, ...own.filter((c) => !crops.some((k) => k.toLowerCase() === c.toLowerCase()))], fertilisers: ferts, years }, {
      onSuccess: (f) => { localStorage.removeItem(DRAFT); toast.success(L(`${name} limehifadhiwa.`, `${name} saved.`)); onDone(f); },
      onError: (e) => warn(L("Shamba halijahifadhiwa", "The farm was not saved"), e instanceof ApiError ? e.message : L("Imeshindikana. Jaribu tena.", "It failed. Try again.")),
    });
  };

  return (
    <>
      <Back to="/shamba" title={skip ? L("Shamba lako", "Your farm") : farm ? L("Badilisha shamba", "Edit farm") : L("Ongeza shamba", "Add a farm")} onClick={step > 1 ? () => setStep(step - 1) : skip}
        action={skip && <button type="button" onClick={skip} className="min-h-11 px-2 text-[15px] font-bold text-brand">{L("Ruka kwa sasa", "Skip for now")}</button>} />
      <Bars total={3} done={step} />
      {step === 1 && <div data-field="place"><LocationPicker value={spot} onChange={setSpot} boundary={farm?.boundary} /></div>}
      {step === 2 && (
        <div className="flex flex-col gap-4">
          <Field name="name" label={L("Jina la shamba", "Farm name")}><input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} placeholder={L("Mfano: Shamba la bondeni", "e.g. Valley farm")} /></Field>
          <Stepper value={acres} onChange={setAcres} min={0.5} step={0.5} word={L("ekari", "acres")} label={L("Ekari ngapi?", "How many acres?")} />
          <h3 data-field="crops" className="text-[17px] font-semibold">{L("Unalima nini hapo?", "What do you grow there?")}</h3>
          <Chips label={L("Mazao", "Crops")} value={other === null ? crops : [...crops, OTHER]}
            onChange={(v) => (v === OTHER ? setOther(other === null ? "" : null) : setCrops(toggle(crops, v)))}
            options={CROPS.map((c) => ({ v: c.v, label: pick(CROPS, c.v, lang) }))} />
          {other !== null && (
            <Field name="other" label={L("Zao lingine", "Other crop")} hint={L("Ukilima zaidi ya moja, tenganisha kwa koma.", "If you grow more than one, separate them with commas.")}>
              <input className={fieldClass} autoFocus value={other} maxLength={120} onChange={(e) => setOther(e.target.value)} placeholder={L("Mfano: Chai, Ndizi", "e.g. Tea, Bananas")} />
            </Field>
          )}
        </div>
      )}
      {step === 3 && (
        <div className="flex flex-col gap-4">
          <h3 className="text-[17px] font-semibold">{L("Unatumia mbolea gani zaidi?", "Which fertiliser do you use?")}</h3>
          <Chips label={L("Mbolea", "Fertiliser")} value={ferts} onChange={(v) => setFerts(toggle(ferts, v))} options={FERTILISERS.map((c) => ({ v: c.v, label: pick(FERTILISERS, c.v, lang) }))} />
          <h3 className="text-[17px] font-semibold">{L("Umelima hapa kwa muda gani?", "How long have you farmed here?")}</h3>
          <Chips label={L("Muda", "Time")} value={years} onChange={setYears} options={YEARS.map(([sw, en]) => ({ v: sw, label: L(sw, en) }))} />
          <p className="text-[12.5px] text-muted-foreground">{L("Timu yetu pekee ndiyo inaona hili.", "Only our team sees this.")}</p>
        </div>
      )}
      {error && <Note tone="alert">{error}</Note>}
      <StickyBar>
        <Button busy={save.isPending} onClick={next}>{step < 3 ? L("Endelea", "Continue") : L("Hifadhi shamba", "Save farm")}</Button>
      </StickyBar>
      {farm && step === 1 && <Button look="danger" busy={remove.isPending} onClick={() => setAsk(true)}>{L("Futa shamba", "Delete farm")}</Button>}
      {farm && (
        <Confirm open={ask} onClose={() => setAsk(false)} title={L("Futa shamba hili?", "Delete this farm?")} text={L("Shamba hili litaondolewa kwenye akaunti yako.", "This farm will be removed from your account.")} yes={L("Futa", "Delete")}
          onYes={() => remove.mutate(farm.id, { onSuccess: () => onDone() })} />
      )}
    </>
  );
};
