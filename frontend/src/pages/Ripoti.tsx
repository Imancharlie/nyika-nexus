import { useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { useReports } from "@/hooks/useField";
import { fetchFile } from "@/lib/api";
import { useL } from "@/lib/l";
import { Back, ButtonLink, Card, Hint, Lines, Load } from "@/app/kit";
import { DownloadButton, KINDS } from "@/app/reports";
import { cn } from "@/lib/utils";
import type { FarmReport } from "@/types";

const LEVEL = { low: ["Chini", "Low"], good: ["Nzuri", "Good"], high: ["Juu", "High"] } as const;

const MapImage = ({ r }: { r: FarmReport }) => {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let made = "";
    if (r.hasImage) void fetchFile(`/reports/${r.id}/image/`).then((b) => setUrl((made = URL.createObjectURL(b)))).catch(() => undefined);
    return () => { if (made) URL.revokeObjectURL(made); };
  }, [r.id, r.hasImage]);
  return url ? <img src={url} alt={r.title} className="w-full rounded-[18px]" /> : null;
};

const Ripoti = () => {
  const { id } = useParams();
  const { L, day } = useL();
  const q = useReports();
  return (
    <>
      <Back to="/shamba" title={L("Ripoti", "Report")} />
      <Load q={q}>
        {(list) => {
          const r = list.find((x) => String(x.id) === id);
          if (!r) return <Card>{L("Ripoti hii haipo.", "This report does not exist.")}</Card>;
          return (
            <>
              <div><h2 className="text-[26px] font-bold leading-[1.1] tracking-[-.035em]">{r.title}</h2><Hint className="mt-1">{day(r.createdAt)}, {L(KINDS[r.kind][0], KINDS[r.kind][1])}</Hint></div>
              <MapImage r={r} />
              {r.results.length > 0 && (
                <Card className="flex flex-col gap-3">
                  <h3 className="text-[17px] font-semibold">{L("Majibu", "Results")}</h3>
                  <Lines rows={r.results.map((x) => ({ k: x.k, v: <span className="flex items-center justify-end gap-2">{x.level && <span className={cn("rounded-full px-2 py-0.5 text-[12px] font-bold", x.level === "good" ? "bg-brand-tint text-brand-deep" : "bg-amber-tint text-amber-ink")}>{L(LEVEL[x.level][0], LEVEL[x.level][1])}</span>}{x.v}</span> }))} />
                </Card>
              )}
              {r.meaning && <Card className="flex flex-col gap-1"><h3 className="text-[17px] font-semibold">{L("Maana yake", "What it means")}</h3><p className="text-[15px] leading-relaxed">{r.meaning}</p></Card>}
              {r.advice && <Card className="flex flex-col gap-1"><h3 className="text-[17px] font-semibold">{L("Nini cha kufanya", "What to do next")}</h3><p className="whitespace-pre-line text-[15px] leading-relaxed">{r.advice}</p></Card>}
              <DownloadButton r={r} />
              <ButtonLink look="soft" to="/mshauri"><MessageCircle className="h-5 w-5" /> {L("Uliza kuhusu ripoti hii", "Ask about this report")}</ButtonLink>
            </>
          );
        }}
      </Load>
    </>
  );
};
export default Ripoti;
