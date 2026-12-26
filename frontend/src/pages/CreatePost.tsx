import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ImagePlus, Link2, PenLine, Upload, Video, X } from "lucide-react";
import ImagePreview from "@/components/ImagePreview";
import YouTube from "@/components/YouTube";
import { useAuth } from "@/context/AuthContext";
import { useCreatePost } from "@/hooks/useApi";
import { ApiError } from "@/lib/api";
import { useL } from "@/lib/l";
import { warn } from "@/lib/warn";
import { youtubeId } from "@/lib/youtube";
import { cn } from "@/lib/utils";
import { Back, Button, Face, fieldClass } from "@/app/kit";

type Mode = "picha" | "andika" | "video";

/** A new post. Photo first, then words, then video (a file from the phone, or a YouTube link). */
const CreatePost = () => {
  const { L } = useL();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const groupId = params.get("group");
  const backTo = groupId ? `/vikundi/${groupId}` : "/post";
  const { user } = useAuth();
  const create = useCreatePost();
  const [mode, setMode] = useState<Mode>("picha");
  const [text, setText] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [video, setVideo] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [how, setHow] = useState<"file" | "link">("file");
  const [link, setLink] = useState("");

  useEffect(() => {
    if (!image) return setImageUrl("");
    const u = URL.createObjectURL(image);
    setImageUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [image]);
  useEffect(() => {
    if (!video) return setVideoUrl("");
    const u = URL.createObjectURL(video);
    setVideoUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [video]);

  const tabs: { id: Mode; sw: string; en: string; icon: typeof Video }[] = [
    { id: "picha", sw: "Picha", en: "Photo", icon: ImagePlus },
    { id: "andika", sw: "Maandishi", en: "Text", icon: PenLine },
    { id: "video", sw: "Video", en: "Video", icon: Video },
  ];

  const publish = async () => {
    const hasLink = how === "link" && link.trim();
    if (mode === "picha" && !image) return warn(L("Chagua picha", "Choose a photo"), L("Gusa kisanduku cha picha ili kuchagua picha kutoka kwenye simu yako.", "Tap the photo box to pick a picture from your phone."), "media");
    if (mode === "andika" && !text.trim()) return warn(L("Andika kitu", "Write something"), L("Andika ujumbe wako kabla ya kuchapisha.", "Write your message before posting."), "text");
    if (mode === "video" && how === "file" && !video) return warn(L("Chagua video", "Choose a video"), L("Pakia video kutoka kwenye simu yako, au bandika kiungo cha YouTube.", "Upload a video from your phone, or paste a YouTube link."), "media");
    if (mode === "video" && how === "link" && !youtubeId(link)) return warn(L("Kiungo hakijakaa sawa", "That link does not look right"), hasLink ? L("Bandika kiungo kamili cha video ya YouTube, kinachoanza na https://", "Paste the full link of a YouTube video, starting with https://") : L("Bandika kiungo cha video ya YouTube.", "Paste a YouTube video link."), "media");
    const body = new FormData();
    body.append("text", text.trim());
    if (mode === "picha" && image) body.append("imageFile", image);
    if (mode === "video" && how === "file" && video) body.append("videoFile", video);
    if (mode === "video" && how === "link") body.append("videoUrl", link.trim());
    if (groupId) body.append("groupId", groupId);
    try {
      await create.mutateAsync(body);
    } catch (err) {
      return warn(L("Chapisho halijatumwa", "Post not sent"), err instanceof ApiError ? err.message : L("Hatukuweza kutuma. Jaribu tena.", "We could not send it. Try again."));
    }
    toast.success(L("Limechapishwa.", "Posted."));
    navigate(backTo, { replace: true });
  };

  const pickBox = (accept: string, onFile: (f: File | null) => void, icon: typeof Video, sw: string, en: string, sub: string, subEn: string) => {
    const Icon = icon;
    return (
      <label data-field="media" className="flex min-h-[220px] cursor-pointer flex-col items-center justify-center gap-3 rounded-[24px] border-2 border-dashed border-input bg-card p-6 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-brand-tint text-brand"><Icon className="h-8 w-8" strokeWidth={1.6} /></span>
        <span className="text-[17px] font-semibold">{L(sw, en)}</span>
        <span className="text-[12.5px] text-muted-foreground">{L(sub, subEn)}</span>
        <input type="file" accept={accept} className="sr-only" onChange={(e) => { onFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />
      </label>
    );
  };

  const remove = (fn: () => void) => (
    <button type="button" onClick={fn} aria-label={L("Ondoa", "Remove")} className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-black/65 text-white backdrop-blur"><X className="h-5 w-5" /></button>
  );

  return (
    <>
      <Back to={backTo} title={L("Chapisho jipya", "New post")} />
      <div className="flex items-center gap-3">
        <Face src={user?.avatar} name={user?.fullName ?? ""} className="h-11 w-11" />
        <div className="leading-tight"><p className="text-[15px] font-semibold">{user?.fullName}</p><p className="text-[12.5px] text-muted-foreground">{user?.region || user?.location}</p></div>
      </div>

      <div role="tablist" aria-label={L("Aina ya chapisho", "Kind of post")} className="grid grid-cols-3 gap-1.5 rounded-full bg-card p-1.5">
        {tabs.map(({ id, sw, en, icon: Icon }) => (
          <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => setMode(id)} className={cn("flex min-h-12 items-center justify-center gap-2 rounded-full text-[15px] font-bold transition-colors", mode === id ? "bg-brand text-white" : "text-muted-foreground")}>
            <Icon className="h-5 w-5" /> {L(sw, en)}
          </button>
        ))}
      </div>

      {mode === "picha" && (imageUrl ? (
        <div className="relative -mx-4 sm:mx-0">{remove(() => setImage(null))}<ImagePreview src={imageUrl} className="max-h-[480px] w-full object-cover sm:rounded-[24px]" /></div>
      ) : pickBox("image/*", setImage, ImagePlus, "Chagua picha", "Choose a photo", "Kutoka kwenye simu yako", "From your phone"))}

      {mode === "video" && (
        <>
          <div className="grid grid-cols-2 gap-1.5 rounded-full bg-card p-1.5">
            <button type="button" onClick={() => setHow("file")} className={cn("flex min-h-11 items-center justify-center gap-2 rounded-full text-[14px] font-bold", how === "file" ? "bg-ink text-white" : "text-muted-foreground")}><Upload className="h-4 w-4" /> {L("Pakia video", "Upload a video")}</button>
            <button type="button" onClick={() => setHow("link")} className={cn("flex min-h-11 items-center justify-center gap-2 rounded-full text-[14px] font-bold", how === "link" ? "bg-ink text-white" : "text-muted-foreground")}><Link2 className="h-4 w-4" /> {L("Kiungo cha YouTube", "YouTube link")}</button>
          </div>
          {how === "file" ? (videoUrl ? (
            <div className="relative -mx-4 sm:mx-0">{remove(() => setVideo(null))}<video src={videoUrl} controls playsInline className="max-h-[480px] w-full bg-black sm:rounded-[24px]" /></div>
          ) : pickBox("video/mp4,video/webm,video/quicktime", setVideo, Video, "Chagua video", "Choose a video", "mp4, webm au mov, hadi MB 30", "mp4, webm or mov, up to 30 MB")) : (
            <div className="flex flex-col gap-3">
              <input data-field="media" type="url" inputMode="url" autoComplete="off" className={fieldClass} value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" aria-label={L("Kiungo cha YouTube", "YouTube link")} />
              {youtubeId(link) ? <YouTube url={link} className="-mx-4 w-[calc(100%+2rem)] sm:mx-0 sm:w-full sm:rounded-[24px]" /> : <p className="text-[12.5px] text-muted-foreground">{L("Bandika kiungo, utaona video hapa kabla ya kuchapisha.", "Paste a link and you will see the video here before you post.")}</p>}
            </div>
          )}
        </>
      )}

      <textarea data-field="text" value={text} onChange={(e) => setText(e.target.value)} maxLength={3000} rows={mode === "andika" ? 9 : 3} aria-label={L("Maandishi", "Text")}
        placeholder={mode === "andika" ? L("Andika unachotaka kushirikisha wakulima wenzako…", "Write what you want to share with other farmers…") : L("Andika kitu kuhusu hili (si lazima)", "Say something about this (optional)")}
        className={`${fieldClass} min-h-0 py-3 leading-relaxed`} />

      <Button busy={create.isPending} onClick={() => void publish()}>{L("Chapisha", "Post")}</Button>
    </>
  );
};

export default CreatePost;
