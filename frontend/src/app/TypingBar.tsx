import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ImagePlus, PenLine, Video } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useL } from "@/lib/l";
import { Face } from "./kit";

/** A bar that looks like a text box and types its own invitation. Tapping it opens the post screen (photo first). */
const TypingBar = ({ to, phrases }: { to: string; phrases: string[] }) => {
  const { user } = useAuth();
  const { L } = useL();
  const [shown, setShown] = useState("");
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(phrases[0] ?? ""); return; }
    let i = 0, n = 0, back = false, t: ReturnType<typeof setTimeout>;
    const tick = () => {
      const word = phrases[i % phrases.length] ?? "";
      if (!back) {
        n += 1;
        setShown(word.slice(0, n));
        if (n >= word.length) { back = true; return void (t = setTimeout(tick, 2600)); }
        t = setTimeout(tick, 120);
      } else {
        n -= 1;
        setShown(word.slice(0, Math.max(0, n)));
        if (n <= 0) { back = false; n = 0; i += 1; return void (t = setTimeout(tick, 600)); }
        t = setTimeout(tick, 45);
      }
    };
    t = setTimeout(tick, 400);
    return () => clearTimeout(t);
  }, [phrases]);

  return (
    <Link to={to} aria-label={L("Andika chapisho jipya", "Write a new post")} className="flex min-h-[64px] items-center gap-3 rounded-[22px] bg-card p-2.5 pr-4">
      <Face src={user?.avatar} name={user?.fullName ?? ""} className="h-11 w-11" />
      <span className="min-w-0 flex-1 truncate rounded-full bg-inset px-4 py-3 text-[15px] text-muted-foreground">
        {shown}<span className="ml-px inline-block h-[1.1em] w-[2px] translate-y-[3px] animate-pulse bg-brand" aria-hidden />
      </span>
      <span className="flex items-center gap-3 text-brand" aria-hidden>
        <ImagePlus className="h-6 w-6" strokeWidth={1.7} /><PenLine className="h-5 w-5" strokeWidth={1.7} /><Video className="h-6 w-6" strokeWidth={1.7} />
      </span>
    </Link>
  );
};

export default TypingBar;
