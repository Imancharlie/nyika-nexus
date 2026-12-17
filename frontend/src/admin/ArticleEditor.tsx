import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FileUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useCategories } from "@/hooks/useApi";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { useL } from "@/lib/l";
import { Back, Button, Card, Chips, Field, Hint, Load, Note, fieldClass } from "@/app/kit";
import type { LearningArticle } from "@/types";
import { adminApi, useAdminMutation, useAdminQuery } from "./lib";

type Part = { title: string; body: string };

/** Write an article, or upload a Word or PDF file and check what was read before saving. */
const ArticleEditor = () => {
  const { id } = useParams();
  const q = useAdminQuery<LearningArticle>(`/admin/articles/${id}/`, !!id);
  return id ? <Load q={q}>{(a) => <Form key={a.id} old={a} />}</Load> : <Form />;
};

const Form = ({ old }: { old?: LearningArticle }) => {
  const { L } = useL();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: cats = [] } = useCategories();
  const [title, setTitle] = useState(old?.title ?? "");
  const [titleEn, setTitleEn] = useState(old?.titleEn ?? "");
  const [cat, setCat] = useState(old?.categoryId ?? "");
  const [parts, setParts] = useState<Part[]>(old?.sections?.length ? old.sections : [{ title: "", body: "" }]);
  const [partsEn, setPartsEn] = useState<Part[]>(old?.sectionsEn ?? []);
  const [video, setVideo] = useState(old?.videoUrl ?? "");
  const [checked, setChecked] = useState(!!old?.checkedBy);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const canCheck = user?.role === "agronomist" || user?.role === "manager";

  const save = useAdminMutation((b: { publish: boolean }) => {
    const body = { title, titleEn, categoryId: cat, sections: parts.filter((p) => p.body.trim()), sectionsEn: partsEn.filter((p) => p.body.trim()), videoUrl: video, ...(canCheck ? { checked } : {}), published: b.publish };
    return old ? adminApi.patch(`/admin/articles/${old.id}/`, body) : adminApi.post("/admin/articles/", body);
  });
  const go = (publish: boolean) => {
    setError("");
    if (!title.trim() || !cat) return setError(L("Weka kichwa na kundi.", "Add a title and a category."));
    if (!parts.some((p) => p.body.trim())) return setError(L("Andika angalau sehemu moja.", "Write at least one part."));
    save.mutate({ publish }, {
      onSuccess: () => { toast.success(publish ? L("Imechapishwa", "Published") : L("Rasimu imehifadhiwa", "Draft saved")); navigate("/jifunze"); },
      onError: (e) => setError(e instanceof ApiError ? e.message : L("Imeshindikana", "It failed")),
    });
  };
  const read = async (file?: File) => {
    if (!file) return;
    setReading(true); setError("");
    const fd = new FormData(); fd.append("file", file);
    try {
      const r = await adminApi.post<{ title: string; sections: Part[] }>("/admin/articles/extract/", fd);
      setTitle((t) => t || r.title); setParts(r.sections.length ? r.sections : parts);
      toast.success(L("Imesomwa. Angalia maandishi kabla ya kuhifadhi.", "Read. Check the text before saving."));
    } catch (e) { setError(e instanceof ApiError ? e.message : L("Faili halikusomeka", "The file could not be read")); }
    setReading(false);
  };
  const setPart = (list: Part[], set: (p: Part[]) => void, i: number, k: keyof Part, v: string) => set(list.map((p, j) => (j === i ? { ...p, [k]: v } : p)));

  return (
    <>
      <Back to="/jifunze" title={old ? L("Badilisha makala", "Edit article") : L("Makala mpya", "New article")} />
      <label className="flex min-h-[60px] cursor-pointer items-center gap-3 rounded-[18px] border-2 border-dashed border-input bg-card px-4">
        <FileUp className="h-6 w-6 text-brand" />
        <span className="flex flex-col"><span className="font-semibold">{reading ? L("Inasoma…", "Reading…") : L("Pakia Word au PDF", "Upload Word or PDF")}</span><span className="text-[12.5px] text-muted-foreground">{L("Tunaisoma kisha unaangalia.", "We read it, then you check it.")}</span></span>
        <input type="file" accept=".docx,.pdf" className="sr-only" onChange={(e) => void read(e.target.files?.[0])} />
      </label>
      <Field label={L("Kichwa", "Title")}><input className={fieldClass} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field label={L("Kundi", "Category")}>
        <Chips label={L("Kundi", "Category")} value={cat} onChange={setCat} options={cats.map((c) => ({ v: c.id, label: c.name }))} />
      </Field>
      {parts.map((p, i) => (
        <Card key={i} className="flex flex-col gap-2">
          <input aria-label={L("Kichwa cha sehemu", "Part title")} className={fieldClass} placeholder={L("Kichwa cha sehemu", "Part title")} value={p.title} onChange={(e) => setPart(parts, setParts, i, "title", e.target.value)} />
          <textarea aria-label={L("Maandishi", "Text")} rows={5} className={`${fieldClass} py-3`} value={p.body} onChange={(e) => setPart(parts, setParts, i, "body", e.target.value)} />
          {parts.length > 1 && <button type="button" className="flex min-h-11 items-center gap-1.5 self-end text-sm font-bold text-alert" onClick={() => setParts(parts.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /> {L("Ondoa", "Remove")}</button>}
        </Card>
      ))}
      <Button look="soft" small className="self-start" onClick={() => setParts([...parts, { title: "", body: "" }])}><Plus className="h-5 w-5" /> {L("Sehemu nyingine", "Another part")}</Button>
      <Field label={L("Video (kiungo cha YouTube)", "Video (YouTube link)")}><input type="url" inputMode="url" className={fieldClass} value={video} onChange={(e) => setVideo(e.target.value)} /></Field>
      <details className="rounded-[18px] bg-card p-4">
        <summary className="min-h-11 cursor-pointer text-[15px] font-semibold">{L("Toleo la English", "English version")}</summary>
        <div className="mt-2 flex flex-col gap-3">
          <Field label="Title"><input className={fieldClass} value={titleEn} onChange={(e) => setTitleEn(e.target.value)} /></Field>
          {(partsEn.length ? partsEn : [{ title: "", body: "" }]).map((p, i, list) => (
            <div key={i} className="flex flex-col gap-2">
              <input aria-label="Part title" className={fieldClass} placeholder="Part title" value={p.title} onChange={(e) => setPart(list, setPartsEn, i, "title", e.target.value)} />
              <textarea aria-label="Text" rows={4} className={`${fieldClass} py-3`} value={p.body} onChange={(e) => setPart(list, setPartsEn, i, "body", e.target.value)} />
            </div>
          ))}
          <Button look="soft" small className="self-start" onClick={() => setPartsEn([...(partsEn.length ? partsEn : [{ title: "", body: "" }]), { title: "", body: "" }])}>+</Button>
        </div>
      </details>
      {canCheck ? (
        <Chips label={L("Ukaguzi", "Check")} value={checked ? "yes" : "no"} onChange={() => setChecked(!checked)} options={[{ v: "yes", label: L("Nimekagua makala hii", "I have checked this article") }]} />
      ) : <Hint>{L("Mtaalamu wa kilimo akague kabla ya kuchapisha.", "An agronomist must check it before it is published.")}</Hint>}
      {error && <Note tone="alert">{error}</Note>}
      <div className="flex gap-2">
        <Button look="soft" className="flex-1" busy={save.isPending} onClick={() => go(false)}>{old?.published ? L("Ondoa hadharani", "Unpublish") : L("Hifadhi rasimu", "Save draft")}</Button>
        <Button className="flex-1" busy={save.isPending} disabled={!canCheck} onClick={() => go(true)}>{L("Chapisha", "Publish")}</Button>
      </div>
    </>
  );
};
export default ArticleEditor;
