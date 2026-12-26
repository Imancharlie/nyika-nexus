import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useL } from "@/lib/l";

const REACH = 64; // how far the circle must come down before letting go refreshes
const skip = (t: EventTarget | null) =>
  t instanceof Element && !!t.closest('.leaflet-container, [role="dialog"], [role="alertdialog"], [data-vaul-drawer], input, textarea, select, .no-pull');

/** Pull the page down from the top to load fresh data, as in any phone app. Only on touch screens. */
const PullToRefresh = () => {
  const { L } = useL();
  const qc = useQueryClient();
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const from = useRef<{ x: number; y: number } | null>(null);
  const dist = useRef(0);
  const working = useRef(false);

  useEffect(() => {
    if (!("ontouchstart" in window) && navigator.maxTouchPoints === 0) return;
    const down = (e: TouchEvent) => {
      from.current = null;
      if (working.current || window.scrollY > 0 || e.touches.length !== 1 || skip(e.target)) return;
      from.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      dist.current = 0;
    };
    const move = (e: TouchEvent) => {
      const f = from.current;
      if (!f) return;
      const dy = e.touches[0].clientY - f.y;
      const dx = e.touches[0].clientX - f.x;
      if (window.scrollY > 0 || dy <= 0 || Math.abs(dx) > Math.abs(dy)) { from.current = null; dist.current = 0; setPull(0); return; }
      dist.current = Math.min(dy * 0.5, REACH * 1.6);
      setPull(dist.current);
    };
    const up = async () => {
      if (!from.current) return;
      from.current = null;
      if (dist.current < REACH) { dist.current = 0; setPull(0); return; }
      working.current = true;
      setBusy(true);
      setPull(REACH);
      await Promise.all([qc.refetchQueries({ type: "active" }).catch(() => undefined), new Promise((r) => setTimeout(r, 700))]);
      working.current = false;
      setBusy(false);
      dist.current = 0;
      setPull(0);
    };
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", up);
    window.addEventListener("touchcancel", up);
    return () => {
      window.removeEventListener("touchstart", down);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", up);
      window.removeEventListener("touchcancel", up);
    };
  }, [qc]);

  if (pull === 0 && !busy) return null;
  const ready = pull >= REACH;
  return (
    <div role="status" aria-label={L("Inasasisha", "Refreshing")} className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center lg:hidden"
      style={{ transform: `translateY(calc(env(safe-area-inset-top) + ${Math.max(pull - 36, -36)}px))`, opacity: Math.min(1, pull / 40), transition: from.current ? "none" : "transform .2s ease, opacity .2s ease" }}>
      <span className="grid h-10 w-10 place-items-center rounded-full bg-card text-brand shadow-md">
        <RefreshCw className={busy ? "h-5 w-5 animate-spin" : "h-5 w-5"} strokeWidth={2} style={busy ? undefined : { transform: `rotate(${pull * 4}deg)`, opacity: ready ? 1 : 0.7 }} />
      </span>
    </div>
  );
};

export default PullToRefresh;
