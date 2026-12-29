import { useParams } from "react-router-dom";
import { Bell, BellOff, Share2 } from "lucide-react";
import { toast } from "sonner";
import { useCampaigns, useRemind } from "@/hooks/useField";
import { usePackages } from "@/hooks/useApi";
import { dateRange, useL, countdown } from "@/lib/l";
import { formatTZS } from "@/lib/utils";
import { Back, Button, ButtonLink, Card, Lines, Load, Note, Hint, Photo } from "@/app/kit";
import { Countdown, campaignPhoto } from "@/app/campaigns";
import type { TripGroup } from "@/types";

const Kampeni = () => {
  const { id } = useParams();
  const { L, lang, day } = useL();
  const camps = useCampaigns();
  const packages = usePackages();
  const remind = useRemind();
  const c = camps.data?.find((x) => x.id === id);
  const started = c ? countdown(c.startsOn, "en").num === "Now" : false;

  const share = async () => {
    const text = L(`Drone za Agrimika zinakuja ${c?.name}, ${dateRange(c!.startsOn, c!.endsOn, lang)}.`, `Agrimika drones are coming to ${c?.name}, ${dateRange(c!.startsOn, c!.endsOn, lang)}.`);
    const url = `${location.origin}/kampeni/${id}`;
    if (navigator.share) await navigator.share({ text, url }).catch(() => undefined);
    else window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, "_blank", "noopener");
  };

  return (
    <>
      <Back to="/huduma" title={L("Kampeni", "Campaign")} />
      {camps.isLoading ? <Load q={camps}>{() => null}</Load> : !c ? (
        <Note>{L("Kampeni hii imeisha au haipo.", "This campaign is over or does not exist.")}</Note>
      ) : (
        <>
          <div className="relative h-[240px] overflow-hidden rounded-[20px] text-white">
            <Photo src={campaignPhoto(c)} className="absolute inset-0 h-full w-full object-[50%_25%]" />
            <span className="absolute inset-0 bg-gradient-to-b from-black/5 via-black/20 to-black/80" />
            <Countdown from={c.startsOn} className="absolute right-3 top-3" />
            <span className="absolute inset-x-4 bottom-4">
              <span className="block text-[28px] font-semibold leading-tight tracking-tight">{c.name}</span>
              <span className="text-[15px] font-medium">{dateRange(c.startsOn, c.endsOn, lang)}, {c.region}</span>
            </span>
          </div>

          {(c.why || c.whyEn) && <p className="px-1 text-base leading-relaxed">{L(c.why, c.whyEn)}</p>}

          <Card>
            <Lines rows={[
              ...(c.places ? [{ k: L("Maeneo", "Places"), v: c.places }] : []),
              ...(c.crops ? [{ k: L("Mazao makuu", "Main crops"), v: c.crops }] : []),
              { k: L("Usafiri", "Transport"), v: c.freeTransport ? L("Bure siku hizi", "Free on these days") : L("Unalipiwa", "Charged") },
            ]} />
          </Card>

          <Load q={packages}>
            {(list) => (
              <Card className="flex flex-col gap-3">
                <h2 className="text-[17px] font-semibold">{L("Huduma na bei", "Services and prices")}</h2>
                <Lines rows={list.map((p) => {
                  const price = p.kind === "spray" && c.pricePerAcre ? c.pricePerAcre : p.price;
                  return { k: L(p.name, p.nameEn || p.name), v: price ? <>{formatTZS(price)} <span className="text-[12.5px] font-medium text-muted-foreground">{p.unit === "acre" ? L("kwa ekari", "per acre") : p.unit === "sample" ? L("kwa sampuli", "per sample") : ""}</span></> : L("Tunathibitisha", "On request") };
                })} />
                <Hint>{L("Dawa au mbolea unaleta mwenyewe.", "You bring your own pesticide or fertiliser.")}</Hint>
              </Card>
            )}
          </Load>

          {c.groups.length > 0 && (
            <Card className="flex flex-col gap-3">
              <h2 className="text-[17px] font-semibold">{L("Vikundi vilivyopo", "Open groups")}</h2>
              <Lines rows={c.groups.map((g: TripGroup) => ({ k: `${g.place}, ${day(g.day)}`, v: L(`Ekari ${g.acres} / ${g.goalAcres}`, `${g.acres} / ${g.goalAcres} acres`) }))} />
            </Card>
          )}

            <div className="flex gap-2">
              {!started && (
                <Button look="white" small className="flex-1" busy={remind.isPending} onClick={() => remind.mutate(c.id, { onSuccess: (r) => toast.success(r.reminded ? L("Tutakukumbusha.", "We will remind you.") : L("Hutapata ukumbusho.", "No reminder.")) })}>
                  {c.reminded ? <BellOff className="h-5 w-5" /> : <Bell className="h-5 w-5" />} {c.reminded ? L("Acha ukumbusho", "Stop reminder") : L("Nikumbushe", "Remind me")}
                </Button>
              )}
              <Button look="white" small className="flex-1" onClick={() => void share()}><Share2 className="h-5 w-5" /> {L("Shiriki", "Share")}</Button>
            </div>
          <div className="sticky bottom-[calc(70px+env(safe-area-inset-bottom))] z-10 -mx-4 flex flex-col bg-background/95 px-4 py-3 backdrop-blur md:bottom-0">
            <ButtonLink to={`/huduma?kampeni=${c.id}`}>{L("Jiunge na uagize", "Join and order")}</ButtonLink>
          </div>
        </>
      )}
    </>
  );
};

export default Kampeni;
