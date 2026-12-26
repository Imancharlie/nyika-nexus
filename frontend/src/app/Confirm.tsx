import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useIsMobile } from "@/hooks/use-mobile";
import { useL } from "@/lib/l";

/** Asks before something is taken away. On a phone it rises from the bottom and can be swiped away. */
export const Confirm = ({ open, title, text, yes, onYes, onClose }: { open: boolean; title: string; text: string; yes: string; onYes: () => void; onClose: () => void }) => {
  const { L } = useL();
  const phone = useIsMobile();

  if (phone)
    return (
      <Drawer open={open} onOpenChange={(o) => !o && onClose()} shouldScaleBackground={false}>
        <DrawerContent className="rounded-t-[28px] border-0 px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <div className="flex flex-col gap-5 pt-4">
            <div className="flex flex-col gap-2">
              <DrawerTitle className="text-[20px] font-semibold tracking-tight">{title}</DrawerTitle>
              <DrawerDescription className="text-[15.5px] leading-relaxed text-foreground/80">{text}</DrawerDescription>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="press h-12 flex-1 rounded-2xl border border-border text-[15px] font-bold">{L("Hapana", "No")}</button>
              <button type="button" onClick={() => { onYes(); onClose(); }} className="press h-12 flex-1 rounded-2xl bg-alert text-[15px] font-bold text-white">{yes}</button>
            </div>
          </div>
        </DrawerContent>
      </Drawer>
    );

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
