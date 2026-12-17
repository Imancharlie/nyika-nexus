import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { onWarn, type Warning } from "@/lib/warn";
import { useL } from "@/lib/l";

const WarnHost = () => {
  const { L } = useL();
  const [w, setW] = useState<Warning | null>(null);
  useEffect(() => { onWarn(setW); return () => onWarn(null); }, []);
  return (
    <AlertDialog open={!!w} onOpenChange={(o) => !o && setW(null)}>
      <AlertDialogContent className="w-[calc(100%-32px)] max-w-sm gap-5 rounded-[28px] border-0 p-6">
        <AlertDialogHeader className="items-center gap-3 text-center sm:text-center">
          {w?.tone === "info"
            ? <span className="grid h-14 w-14 place-items-center rounded-full bg-brand-tint text-brand"><CheckCircle2 className="h-7 w-7" /></span>
            : <span className="grid h-14 w-14 place-items-center rounded-full bg-amber-100 text-amber-700"><AlertTriangle className="h-7 w-7" /></span>}
          <AlertDialogTitle className="text-[21px] font-semibold tracking-tight">{w?.title}</AlertDialogTitle>
          <AlertDialogDescription className="text-[16px] leading-relaxed text-foreground/80">{w?.text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="sm:justify-center">
          <AlertDialogAction className="h-12 w-full rounded-2xl bg-brand text-[16px] font-bold text-white hover:bg-brand/90">{L("Sawa", "OK")}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default WarnHost;
