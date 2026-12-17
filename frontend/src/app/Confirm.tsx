import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useL } from "@/lib/l";

/** Asks before something is taken away. A pop-up instead of the browser's own box. */
export const Confirm = ({ open, title, text, yes, onYes, onClose }: { open: boolean; title: string; text: string; yes: string; onYes: () => void; onClose: () => void }) => {
  const { L } = useL();
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent className="w-[calc(100%-32px)] max-w-sm gap-5 rounded-[28px] border-0 p-6">
        <AlertDialogHeader className="gap-2 text-left sm:text-left">
          <AlertDialogTitle className="text-[20px] font-semibold tracking-tight">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-[15.5px] leading-relaxed text-foreground/80">{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-row gap-2 sm:space-x-0">
          <AlertDialogCancel className="mt-0 h-12 flex-1 rounded-2xl text-[15px] font-bold">{L("Hapana", "No")}</AlertDialogCancel>
          <AlertDialogAction onClick={onYes} className="h-12 flex-1 rounded-2xl bg-alert text-[15px] font-bold text-white hover:bg-alert/90">{yes}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
