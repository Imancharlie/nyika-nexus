import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, Trash2, ZoomIn } from "lucide-react";
import { toast } from "sonner";
import { useAuth, type User } from "@/context/AuthContext";
import { api, ApiError } from "@/lib/api";
import { useL } from "@/lib/l";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button, Face } from "./kit";

const VIEW = 260; // size of the round window on screen
const OUT = 512; // size of the photo that is sent

/** The person's photo, with a camera button. Choose, drag and zoom, then save. */
export const PhotoEditor = () => {
  const { user, setUser } = useAuth();
  const { L } = useL();
  const [menu, setMenu] = useState(false);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => () => { if (img) URL.revokeObjectURL(img.src); }, [img]);
  if (!user) return null;

  const base = img ? VIEW / Math.min(img.naturalWidth, img.naturalHeight) : 1;
  const size = img ? { w: img.naturalWidth * base * zoom, h: img.naturalHeight * base * zoom } : { w: 0, h: 0 };
  const hold = (p: { x: number; y: number }, s = size) => {
    const mx = Math.max(0, (s.w - VIEW) / 2), my = Math.max(0, (s.h - VIEW) / 2);
    return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) };
  };
  const setScale = (z: number) => {
    setZoom(z);
    if (img) setPos((p) => hold(p, { w: img.naturalWidth * base * z, h: img.naturalHeight * base * z }));
  };

  const choose = (file?: File) => {
    if (!file) return;
    const el = new Image();
    el.onload = () => { setImg(el); setZoom(1); setPos({ x: 0, y: 0 }); setMenu(false); };
    el.onerror = () => { URL.revokeObjectURL(el.src); toast.error(L("Picha hii haifunguki. Tumia JPG au PNG.", "This picture does not open. Use JPG or PNG.")); };
    el.src = URL.createObjectURL(file);
  };

  const send = async (body: FormData | { avatar: null }, done: string) => {
    setBusy(true);
    try {
      setUser(await api.patch<User>("/auth/me/", body));
      setImg(null); setMenu(false);
      toast.success(done);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : L("Imeshindikana. Jaribu tena.", "It failed. Try again."));
    }
    setBusy(false);
  };

  const save = () => {
    if (!img) return;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = OUT;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const k = OUT / VIEW;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, OUT, OUT);
    ctx.drawImage(img, ((VIEW - size.w) / 2 + pos.x) * k, ((VIEW - size.h) / 2 + pos.y) * k, size.w * k, size.h * k);
    canvas.toBlob((blob) => {
      if (!blob) return void toast.error(L("Imeshindikana. Jaribu picha nyingine.", "It failed. Try another picture."));
      const form = new FormData();
      form.append("avatar", blob, "photo.jpg");
      void send(form, L("Picha imehifadhiwa.", "Photo saved."));
    }, "image/jpeg", 0.88);
  };

  const pickClass = "flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl bg-inset px-4 font-semibold focus-within:outline focus-within:outline-2 focus-within:outline-brand";
  return (
    <>
      <button type="button" onClick={() => setMenu(true)} aria-label={L("Badilisha picha yako", "Change your photo")} className="relative rounded-full">
        <Face src={user.avatar} name={user.fullName || user.username} className="h-[92px] w-[92px] text-[30px]" />
        <span className="absolute -bottom-0.5 -right-0.5 grid h-9 w-9 place-items-center rounded-full border-[3px] border-background bg-brand text-white"><Camera className="h-4 w-4" /></span>
      </button>

      <Dialog open={menu || !!img} onOpenChange={(open) => { if (!open && !busy) { setMenu(false); setImg(null); } }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-[22px] bg-card" aria-describedby={undefined}>
          <DialogTitle className="text-[19px] font-semibold">{img ? L("Sogeza picha ikae vizuri", "Move the photo into place") : L("Picha yako", "Your photo")}</DialogTitle>
          {!img ? (
            <div className="flex flex-col gap-2">
              <label className={pickClass}><Camera className="h-5 w-5 text-brand" /> {L("Piga picha", "Take a photo")}<input type="file" accept="image/*" capture="user" className="sr-only" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} /></label>
              <label className={pickClass}><ImagePlus className="h-5 w-5 text-brand" /> {L("Chagua kwenye simu", "Choose from phone")}<input type="file" accept="image/*" className="sr-only" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} /></label>
              {user.avatar && <button type="button" disabled={busy} onClick={() => void send({ avatar: null }, L("Picha imeondolewa.", "Photo removed."))} className="flex min-h-14 items-center gap-3 rounded-2xl px-4 font-semibold text-alert"><Trash2 className="h-5 w-5" /> {L("Ondoa picha", "Remove photo")}</button>}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4">
              <div
                role="application"
                tabIndex={0}
                aria-label={L("Buruta picha, au tumia mishale", "Drag the photo, or use the arrow keys")}
                className="relative touch-none cursor-grab overflow-hidden rounded-full bg-inset active:cursor-grabbing"
                style={{ width: VIEW, height: VIEW }}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX - pos.x, y: e.clientY - pos.y }; }}
                onPointerMove={(e) => { if (drag.current) setPos(hold({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y })); }}
                onPointerUp={() => { drag.current = null; }}
                onPointerCancel={() => { drag.current = null; }}
                onKeyDown={(e) => {
                  const step = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
                  if (step) { e.preventDefault(); setPos((p) => hold({ x: p.x + step[0], y: p.y + step[1] })); }
                }}
              >
                <img src={img.src} alt="" draggable={false} className="absolute max-w-none select-none" style={{ width: size.w, height: size.h, left: (VIEW - size.w) / 2 + pos.x, top: (VIEW - size.h) / 2 + pos.y }} />
              </div>
              <label className="flex w-full min-h-11 items-center gap-3"><ZoomIn className="h-5 w-5 text-muted-foreground" /><span className="sr-only">{L("Kuza", "Zoom")}</span><input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setScale(Number(e.target.value))} className="w-full accent-[rgb(var(--brand))]" /></label>
              <div className="flex w-full gap-2">
                <Button look="soft" small className="flex-1" disabled={busy} onClick={() => { setImg(null); setMenu(true); }}>{L("Nyingine", "Another")}</Button>
                <Button small className="flex-1" disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{L("Hifadhi", "Save")}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
