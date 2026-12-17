import { cn } from "@/lib/utils";

const fade = "radial-gradient(closest-side,#000 0%,rgba(0,0,0,.55) 55%,transparent 100%)";

/** The dot grid from nyikaventure.co.tz, fading out from a corner of a card. The card needs `relative isolate overflow-hidden`. */
const Dots = ({ className }: { className?: string }) => (
  <span aria-hidden="true" style={{ backgroundImage: "radial-gradient(currentColor 1.1px,transparent 1.5px)", backgroundSize: "14px 14px", maskImage: fade, WebkitMaskImage: fade }}
    className={cn("pointer-events-none absolute -right-14 -top-20 -z-10 h-[230px] w-[230px] text-brand opacity-40 sm:-right-16 sm:h-[300px] sm:w-[300px] sm:opacity-50", className)} />
);

export default Dots;
