import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import { useL } from "@/lib/l";
import { cn } from "@/lib/utils";

export type Shot = { src: string; caption: string };

const round = "grid h-12 w-12 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition-colors hover:bg-white/30";

/** One photo on the whole screen. Swipe, use the arrows or the keyboard to see the next one. */
const Lightbox = ({ shots, start, onClose }: { shots: Shot[]; start: number; onClose: () => void }) => {
  const { L } = useL();
  const box = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [at, setAt] = useState(start);
  const many = shots.length > 1;
  const move = (by: number) => many && setAt((i) => (i + by + shots.length) % shots.length);

  useEffect(() => {
    const el = box.current;
    if (el && !el.open) el.showModal();
    const before = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = before; };
  }, []);

  return createPortal(
    <dialog ref={box} aria-label={shots[at].caption} onClose={onClose}
      onClick={(e) => { if (!(e.target as HTMLElement).closest("button, img, p")) box.current?.close(); }}
      onKeyDown={(e) => { if (e.key === "ArrowLeft") move(-1); if (e.key === "ArrowRight") move(1); }}
      onTouchStart={(e) => { touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }}
      onTouchEnd={(e) => {
        const from = touch.current;
        touch.current = null;
        if (!from || (window.visualViewport?.scale ?? 1) > 1) return;
        const dx = e.changedTouches[0].clientX - from.x;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - from.y)) move(dx < 0 ? 1 : -1);
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-black p-0 text-white backdrop:bg-transparent">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between px-4 pb-2 pt-[max(12px,env(safe-area-inset-top))]">
          <span className="text-[15px] tabular-nums text-white/75">{many && `${at + 1} / ${shots.length}`}</span>
          <button type="button" autoFocus onClick={() => box.current?.close()} aria-label={L("Funga", "Close")} className={round}><X className="h-5 w-5" /></button>
        </div>
        <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 sm:px-20">
          <img key={shots[at].src} src={shots[at].src} alt={shots[at].caption} className="max-h-full max-w-full rounded-xl object-contain" />
          {many && <>
            <button type="button" onClick={() => move(-1)} aria-label={L("Picha iliyopita", "Previous photo")} className={cn(round, "absolute left-4 hidden sm:grid")}><ChevronLeft /></button>
            <button type="button" onClick={() => move(1)} aria-label={L("Picha inayofuata", "Next photo")} className={cn(round, "absolute right-4 hidden sm:grid")}><ChevronRight /></button>
          </>}
        </div>
        <div className="flex items-center justify-between gap-3 px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-4 sm:justify-center">
          {many && <button type="button" onClick={() => move(-1)} aria-label={L("Picha iliyopita", "Previous photo")} className={cn(round, "shrink-0 sm:hidden")}><ChevronLeft /></button>}
          <p aria-live="polite" className="flex-1 text-center text-[16px] font-medium leading-snug">{shots[at].caption}</p>
          {many && <button type="button" onClick={() => move(1)} aria-label={L("Picha inayofuata", "Next photo")} className={cn(round, "shrink-0 sm:hidden")}><ChevronRight /></button>}
        </div>
      </div>
    </dialog>,
    document.body,
  );
};

/** Makes the photo inside it open on the whole screen. `shots` is the group it belongs to. */
export const Zoom = ({ shots, start = 0, className, icon = "bottom", children }: { shots: Shot[]; start?: number; className?: string; icon?: "top" | "bottom" | false; children: ReactNode }) => {
  const { L } = useL();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`${L("Kuza picha", "Enlarge photo")}: ${shots[start].caption}`} className={cn("relative block w-full cursor-zoom-in text-left", className)}>
        {children}
        {icon && <span aria-hidden="true" className={cn("absolute right-2.5 grid h-8 w-8 place-items-center rounded-full bg-black/45 text-white backdrop-blur", icon === "top" ? "top-2.5" : "bottom-2.5")}><Maximize2 className="h-4 w-4" /></span>}
      </button>
      {open && <Lightbox shots={shots} start={start} onClose={() => setOpen(false)} />}
    </>
  );
};
