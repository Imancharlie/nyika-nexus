import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Bell, PlusSquare, Share, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useConfig } from "@/hooks/useField";
import { useInstall } from "@/lib/install";
import { pushSupported, turnOnPush } from "@/lib/push";
import { useL } from "@/lib/l";
import { Button } from "./kit";

const DAY = 86_400_000;
type Seen = { times: number; at: number };
const read = (key: string): Seen => { try { return JSON.parse(localStorage.getItem(key) ?? "") as Seen; } catch { return { times: 0, at: 0 }; } };

/** First visit: ask. After "not now": wait 3 days, then 14, then never again. */
const mayAsk = (key: string) => {
  const s = read(key);
  return s.times === 0 || (s.times < 3 && Date.now() - s.at > (s.times === 1 ? 3 : 14) * DAY);
};
const later = (key: string) => localStorage.setItem(key, JSON.stringify({ times: read(key).times + 1, at: Date.now() }));

const INSTALL = "agrimika-install";
const PUSH = "agrimika-push-ask";

export const AppleSteps = () => {
  const { L } = useL();
  return (
    <ol className="flex flex-col gap-2 text-[14px]">
      <li className="flex items-center gap-2.5"><Share className="h-5 w-5 shrink-0 text-brand" /> {L("Bonyeza Share kwenye Safari", "Tap Share in Safari")}</li>
      <li className="flex items-center gap-2.5"><PlusSquare className="h-5 w-5 shrink-0 text-brand" /> {L("Chagua Add to Home Screen", "Choose Add to Home Screen")}</li>
    </ol>
  );
};

/** A small card at the bottom. The page behind it keeps working. One question at a time. */
const Prompts = () => {
  const { L } = useL();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { data: config } = useConfig();
  const { how, install } = useInstall();
  const [ready, setReady] = useState(false);
  const [, again] = useState(0);
  const [asked, setAsked] = useState(false);

  useEffect(() => { const t = window.setTimeout(() => setReady(true), 1200); return () => window.clearTimeout(t); }, []);

  const main = ["/", "/huduma", "/jifunze", "/shamba", "/post", "/ingia", "/jisajili"].includes(pathname);
  if (!ready || !main) return null;

  const showInstall = how !== "none" && mayAsk(INSTALL);
  // Ask about notifications only once the person is signed in, and never right after the install card.
  const showPush = !showInstall && !asked && !!user && pathname === "/" && !!config?.pushKey && pushSupported() && Notification.permission === "default" && mayAsk(PUSH);
  if (!showInstall && !showPush) return null;

  const close = () => { later(showInstall ? INSTALL : PUSH); setAsked(true); again((n) => n + 1); };
  const yes = async () => {
    if (showInstall) {
      const ok = await install();
      later(INSTALL); setAsked(true);
      if (ok) toast.success(L("Agrimika iko kwenye simu yako.", "Agrimika is on your phone."));
    } else {
      const r = await turnOnPush(config!.pushKey);
      later(PUSH);
      if (r === "on") toast.success(L("Arifa zimewashwa.", "Notifications are on."));
      else if (r === "failed") toast.error(L("Imeshindikana. Jaribu kwenye Mipangilio.", "It failed. Try again in Settings."));
    }
    again((n) => n + 1);
  };

  return (
    <section aria-label={showInstall ? L("Weka programu", "Install the app") : L("Arifa", "Notifications")} className={`fixed inset-x-3 z-40 mx-auto max-w-md rounded-[20px] border border-border bg-card p-4 shadow-xl motion-safe:animate-fade-in ${user ? "bottom-[calc(82px+env(safe-area-inset-bottom))] lg:bottom-5 lg:left-auto lg:right-5 lg:w-[400px]" : pathname === "/" ? "bottom-[calc(84px+env(safe-area-inset-bottom))] lg:bottom-5" : "bottom-[calc(12px+env(safe-area-inset-bottom))]"}`}>
      <div className="flex items-start gap-3">
        {showInstall ? <img src="/assets/icons/icon-192x192.png" alt="" className="h-12 w-12 rounded-xl" /> : <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-tint text-brand"><Bell className="h-6 w-6" /></span>}
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-semibold leading-snug">{showInstall ? L("Weka Agrimika kwenye simu", "Put Agrimika on your phone") : user?.isStaff ? L("Upate taarifa za kazi mpya?", "Hear about new work?") : L("Upate taarifa za oda yako?", "Get news about your order?")}</h2>
          <p className="mt-0.5 text-[12.5px] leading-snug text-muted-foreground">{showInstall ? L("Inafunguka haraka, haichukui nafasi kubwa.", "Opens fast and takes little space.") : user?.isStaff ? L("Oda, malipo na maswali.", "Orders, payments and questions.") : L("Bei, siku ya droni na ripoti.", "Price, drone day and reports.")}</p>
        </div>
        <button type="button" onClick={close} aria-label={L("Funga", "Close")} className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center text-muted-foreground"><X className="h-5 w-5" /></button>
      </div>
      {showInstall && how === "apple" ? <div className="mt-3"><AppleSteps /></div> : (
        <div className="mt-3 flex gap-2">
          <Button look="soft" small className="flex-1" onClick={close}>{L("Baadaye", "Later")}</Button>
          <Button small className="flex-1" onClick={() => void yes()}>{showInstall ? L("Weka", "Install") : L("Washa", "Turn on")}</Button>
        </div>
      )}
    </section>
  );
};
export default Prompts;
