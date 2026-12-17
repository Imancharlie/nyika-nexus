import { useState } from "react";
import { Play } from "lucide-react";
import { useL } from "@/lib/l";
import { youtubeId } from "@/lib/youtube";
import { cn } from "@/lib/utils";

/** A YouTube video that looks like part of the app: its picture and a big play button. The player only loads when tapped. */
const YouTube = ({ url, title, className }: { url: string; title?: string; className?: string }) => {
  const { L } = useL();
  const id = youtubeId(url);
  const [on, setOn] = useState(false);
  const [noPicture, setNoPicture] = useState(false);
  if (!id) return null;
  return (
    <div className={cn("relative aspect-video w-full overflow-hidden bg-[#03160d]", className)}>
      {on ? (
        <iframe title={title || "YouTube"} className="absolute inset-0 h-full w-full" allowFullScreen loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin" src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`} />
      ) : (
        <button type="button" onClick={() => setOn(true)} aria-label={L("Cheza video", "Play video")} className="group absolute inset-0 grid place-items-center">
          {!noPicture && <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" onError={() => setNoPicture(true)} className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />}
          <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-black/30" />
          <span className="relative grid h-[68px] w-[68px] place-items-center rounded-full bg-white/95 text-brand-deep shadow-[0_14px_36px_rgba(0,0,0,.4)] transition-transform group-active:scale-95"><Play className="ml-1 h-8 w-8 fill-current" /></span>
          <span className="absolute bottom-3 left-4 rounded-full bg-black/55 px-3 py-1 text-[12.5px] font-semibold text-white backdrop-blur">YouTube</span>
        </button>
      )}
    </div>
  );
};

export default YouTube;
