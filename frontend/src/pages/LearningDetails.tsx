import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Clock,
  Lightbulb,
  ListChecks,
  Pencil,
  PlayCircle,
} from "lucide-react";
import ImagePreview from "@/components/ImagePreview";
import YouTube from "@/components/YouTube";
import { youtubeId } from "@/lib/youtube";
import PageHeader from "@/components/PageHeader";
import LearningCard from "@/components/LearningCard";
import QueryState from "@/components/QueryState";
import NotFound from "./NotFound";
import { useArticles, useCategories, useToggleSaveArticle } from "@/hooks/useApi";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/i18n/LanguageContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { useL } from "@/lib/l";

const LearningDetails = () => {
  const { id } = useParams();
  const { data: articles = [], isLoading } = useArticles();
  const { data: categories = [] } = useCategories();
  const toggleSave = useToggleSaveArticle();
  const toggleSaveArticle = (articleId: string) => toggleSave.mutate(articleId);
  const { t } = useLanguage();
  const { L, lang } = useL();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [question, setQuestion] = useState("");
  const [askError, setAskError] = useState<string | null>(null);

  const ask = (event: FormEvent) => {
    event.preventDefault();
    const current = articles.find((item) => item.id === id);
    const text = question.trim();
    if (!current || text.length < 3) {
      setAskError(t("chat.ask_short"));
      return;
    }
    navigate(`/mshauri?article=${encodeURIComponent(current.id)}&q=${encodeURIComponent(text)}&n=${Date.now()}`);
  };

  if (isLoading) return <QueryState isLoading isError={false}>{null}</QueryState>;
  const article = articles.find((item) => item.id === id);
  if (!article) return <NotFound />;

  const category = categories.find((c) => c.id === article.categoryId);
  const saved = article.saved;
  const related = article.relatedIds
    .map((relatedId) => articles.find((item) => item.id === relatedId))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={t("learn.article")}
        action={
          <button
            type="button"
            onClick={() => toggleSaveArticle(article.id)}
            aria-label={saved ? t("c.unsave") : t("c.save")}
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-full border border-border/70 bg-card transition-colors hover:bg-accent",
              saved && "text-primary"
            )}
          >
            {saved ? <BookmarkCheck className="h-5 w-5" /> : <Bookmark className="h-5 w-5" />}
          </button>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-accent px-2.5 py-1 font-semibold text-primary">
          {category?.name}
        </span>
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          <Clock className="h-3.5 w-3.5" /> {t("c.minutes")} {article.readTime}
        </span>
        <span className="text-muted-foreground">{article.author}</span>
        {user?.isStaff && <Link to={`/admin/makala/${article.id}`} className="ml-auto flex min-h-11 items-center gap-1.5 text-sm font-bold text-brand"><Pencil className="h-4 w-4" /> {L("Badilisha", "Edit")}</Link>}
      </div>

      <h1 className="text-[28px] font-bold leading-[1.12] tracking-[-.035em]">{L(article.title, article.titleEn)}</h1>
      <p className="mt-2 text-[14px] text-muted-foreground">{L(article.description, article.descriptionEn)}</p>

      {article.image && (
        <ImagePreview src={article.image} alt={article.title} className="-mx-4 mt-4 h-64 w-[calc(100%+2rem)] max-w-none rounded-none object-cover sm:mx-0 sm:h-80 sm:w-full sm:rounded-2xl" />
      )}

      {article.videoUrl && youtubeId(article.videoUrl) && <YouTube url={article.videoUrl} title={article.title} className="-mx-4 mt-4 w-[calc(100%+2rem)] sm:mx-0 sm:w-full sm:rounded-2xl" />}
      {article.videoUrl && !youtubeId(article.videoUrl) && (
        <a href={article.videoUrl} target="_blank" rel="noreferrer" className="mt-4 flex min-h-14 items-center gap-3 rounded-[18px] bg-card px-4 font-semibold"><PlayCircle className="h-6 w-6 text-brand" /> {L("Tazama video", "Watch the video")}</a>
      )}

      <div className="mt-5 space-y-5">
        {(lang === "en" && article.sectionsEn?.length ? article.sectionsEn : article.sections).map((section, i) => (
          <section key={`${i}-${section.title}`}>
            <h2 className="mb-1.5 text-[18px] font-semibold">{section.title}</h2>
            {section.image && <ImagePreview src={section.image} alt={section.title} className="-mx-4 mb-3 h-auto max-h-[520px] w-[calc(100%+2rem)] max-w-none rounded-none object-cover sm:mx-0 sm:w-full sm:rounded-2xl" />}
            <p className="whitespace-pre-line text-[16px] leading-relaxed">
              {section.body}
            </p>
          </section>
        ))}
      </div>

      {article.actions.length > 0 && (
      <section className="mt-6 rounded-[18px] bg-card p-4">
        <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-primary">
          <ListChecks className="h-4 w-4" /> {t("learn.actions")}
        </h2>
        <ul className="space-y-2">
          {article.actions.map((action) => (
            <li key={action} className="flex items-start gap-2 text-sm">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              {action}
            </li>
          ))}
        </ul>
      </section>
      )}

      {article.expertTip && (
        <section className="mt-4 flex items-start gap-3 rounded-[18px] bg-card p-4">
          <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
          <div>
            <p className="text-sm font-bold">{t("learn.tip")}</p>
            <p className="text-sm text-muted-foreground">{article.expertTip}</p>
          </div>
        </section>
      )}

      <form onSubmit={ask} className="mt-4 space-y-3 rounded-[18px] bg-card p-4">
        <label htmlFor="makala-swali" className="text-sm font-bold text-primary">
          {t("chat.ask_title")}
        </label>
        <Textarea
          id="makala-swali"
          value={question}
          rows={3}
          placeholder={t("chat.ask_ph")}
          onChange={(event) => {
            setQuestion(event.target.value);
            setAskError(null);
          }}
        />
        {askError && <p className="text-xs font-medium text-destructive">{askError}</p>}
        <Button type="submit" className="w-full rounded-2xl py-5 text-base font-bold">
          {t("chat.ask_send")} <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      {related.length > 0 && (
        <section className="mt-7">
          <h2 className="mb-3 text-base font-bold">{t("learn.related")}</h2>
          <div className="space-y-3">
            {related.map((item) => (
              <LearningCard
                key={item.id}
                article={item}
                saved={item.saved}
                onSave={() => toggleSaveArticle(item.id)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

export default LearningDetails;
