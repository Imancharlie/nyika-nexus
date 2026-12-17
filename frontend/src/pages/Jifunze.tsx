import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { useArticles, useCategories } from "@/hooks/useApi";
import { useAuth } from "@/context/AuthContext";
import { useAdminQuery } from "@/admin/lib";
import type { LearningArticle } from "@/types";
import { useL } from "@/lib/l";
import { Chips, Load, Note, Photo, Title } from "@/app/kit";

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
  const list = useMemo(() => (all ?? []).filter((a) => cat === "all" || a.categoryId === cat), [all, cat]);
  return (
    <>
      <Title action={user?.isStaff ? <Link to="/admin/makala/mpya" className="flex min-h-12 items-center gap-1.5 rounded-full bg-brand px-4 text-[15px] font-bold text-white"><Plus className="h-5 w-5" /> {L("Unda", "Create")}</Link> : undefined}>Agrilearn</Title>
      <Chips label={L("Makundi", "Categories")} wrap={false} value={cat} onChange={setCat} options={[{ v: "all", label: L("Zote", "All") }, ...cats.map((c) => ({ v: c.id, label: c.name }))]} />
      <Load q={q}>
        {() => list.length === 0 ? <Note>{L("Hakuna makala hapa bado.", "No articles here yet.")}</Note> : (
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
