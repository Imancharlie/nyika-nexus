import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, X } from "lucide-react";
import { useArticles, useCategories } from "@/hooks/useApi";
import { useAuth } from "@/context/AuthContext";
import { useAdminQuery } from "@/admin/lib";
import type { LearningArticle } from "@/types";
import { useL } from "@/lib/l";
import { Chips, Load, Note, Photo, Title, fieldClass } from "@/app/kit";

const Jifunze = () => {
  const { user } = useAuth();
  const { L } = useL();
  const open = useArticles();
  // Staff also see drafts here.
  const mine = useAdminQuery<LearningArticle[] | { results: LearningArticle[] }>("/admin/articles/", !!user?.isStaff);
  const all = user?.isStaff && mine.data ? (Array.isArray(mine.data) ? mine.data : mine.data.results) : open.data;
  const q = open;
  const { data: cats = [] } = useCategories();
  const [cat, setCat] = useState("all");
  const [find, setFind] = useState("");
  const [searching, setSearching] = useState(false);
  const list = useMemo(() => {
    const t = find.trim().toLowerCase();
    return (all ?? []).filter((a) => (cat === "all" || a.categoryId === cat) && (!t || `${a.title} ${a.titleEn}`.toLowerCase().includes(t)));
  }, [all, cat, find]);
  const stop = () => { setSearching(false); setFind(""); };
  return (
    <>
      <Title action={<div className="flex items-center gap-2">
        <button type="button" aria-label={L("Tafuta", "Search")} aria-pressed={searching} onClick={() => (searching ? stop() : setSearching(true))} className="press grid h-12 w-12 place-items-center rounded-full bg-card text-ink">{searching ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}</button>
        {user?.isStaff && <Link to="/admin/makala/mpya" className="press flex min-h-12 items-center gap-1.5 rounded-full bg-brand px-4 text-[15px] font-bold text-white"><Plus className="h-5 w-5" /> {L("Unda", "Create")}</Link>}
      </div>}>Agrilearn</Title>
      {searching && <input autoFocus type="search" className={fieldClass} value={find} onChange={(e) => setFind(e.target.value)} placeholder={L("Tafuta makala", "Search articles")} aria-label={L("Tafuta makala", "Search articles")} />}
      <Chips label={L("Makundi", "Categories")} wrap={false} value={cat} onChange={setCat} options={[{ v: "all", label: L("Zote", "All") }, ...cats.map((c) => ({ v: c.id, label: c.name }))]} />
      <Load q={q}>
        {() => list.length === 0 ? <Note>{find.trim() ? L("Hakuna makala inayolingana na ulichotafuta.", "No article matches your search.") : L("Hakuna makala hapa bado.", "No articles here yet.")}</Note> : (
          <div className="flex flex-col gap-3">
            {list.map((a) => (
              <Link key={a.id} to={a.published === false ? `/admin/makala/${a.id}` : `/jifunze/${a.id}`} className="flex gap-3 rounded-[18px] bg-card p-2.5">
                <Photo src={a.image} fallback="/photos/field.webp" className="h-[92px] w-[92px] shrink-0 rounded-[13px]" />
                <span className="flex min-w-0 flex-col justify-center gap-1">
                  <span className="text-base font-semibold leading-snug">{L(a.title, a.titleEn)}</span>
                  <span className="text-[13px] text-muted-foreground">{cats.find((c) => c.id === a.categoryId)?.name}, {L(`dakika ${a.readTime}`, `${a.readTime} min`)}{a.published === false && <b className="ml-2 text-amber">{L("Rasimu", "Draft")}</b>}</span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </Load>
    </>
  );
};
export default Jifunze;
