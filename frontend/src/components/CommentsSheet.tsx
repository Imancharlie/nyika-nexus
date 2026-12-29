import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Send } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Face } from "@/app/kit";
import { useAuth } from "@/context/AuthContext";
import { usePostActions } from "@/hooks/useApi";
import { useLanguage } from "@/i18n/LanguageContext";
import { useL } from "@/lib/l";
import { cn, timeAgo } from "@/lib/utils";
import type { Post } from "@/types";

type Props = {
  post: Post;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComment: (text: string) => void;
};

/** Comments the way people know them: a sheet from the bottom, the box always in reach, anyone can write. */
const CommentsSheet = ({ post, open, onOpenChange, onComment }: Props) => {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const { L } = useL();
  const { removeComment } = usePostActions();
  const [text, setText] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const count = post.comments.length;
  const canRemove = (authorId: number) => !!user && (user.id === authorId || user.id === post.authorId || !!user.isStaff);

  // A new comment scrolls into view; opening puts the cursor in the box.
  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => {
      list.current?.scrollTo({ top: list.current.scrollHeight });
    }, 60);
    return () => window.clearTimeout(id);
  }, [open, count]);

  const send = () => {
    const clean = text.trim();
    if (!clean) return;
    onComment(clean.slice(0, 500));
    setText("");
    input.current?.focus();
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        onOpenAutoFocus={(e) => { e.preventDefault(); input.current?.focus(); }}
        className="mx-auto flex h-[78dvh] max-h-[78dvh] w-full max-w-lg flex-col gap-0 rounded-t-[22px] border-0 p-0 [&>button]:hidden"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-border" aria-hidden />
        <SheetTitle className="shrink-0 border-b border-border px-4 pb-3 pt-2 text-center text-[15px] font-bold">
          {L("Maoni", "Comments")}{count ? ` (${count})` : ""}
        </SheetTitle>
        <SheetDescription className="sr-only">{L("Maoni kwenye chapisho hili", "Comments on this post")}</SheetDescription>

        <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
          {count === 0 ? (
            <div className="grid h-full place-items-center text-center">
              <div>
                <p className="text-[17px] font-bold">{L("Hakuna maoni bado", "No comments yet")}</p>
                <p className="mt-1 text-sm text-muted-foreground">{L("Kuwa wa kwanza kuandika.", "Be the first to write.")}</p>
              </div>
            </div>
          ) : (
            <ul className="space-y-4">
              {post.comments.map((c) => (
                <li key={c.id} className="flex gap-3">
                  <Link to={user?.id === c.authorId ? "/wasifu" : `/watu/${c.authorId}`} onClick={() => onOpenChange(false)} className="shrink-0">
                    <Face src={c.avatar} name={c.author} />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-[15px] leading-snug">
                      <span className="font-bold">{c.author}</span>{" "}
                      <span className="whitespace-pre-line">{c.text}</span>
                    </p>
                    <p className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{c.createdAt ? timeAgo(c.createdAt, lang) : c.time}</span>
                      {canRemove(c.authorId) && (
                        <button
                          type="button"
                          className="font-semibold"
                          onClick={() => removeComment.mutate({ postId: post.id, commentId: c.id })}
                        >
                          {L("Futa", "Delete")}
                        </button>
                      )}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex shrink-0 items-end gap-2.5 border-t border-border bg-card px-3 pb-[calc(.75rem+env(safe-area-inset-bottom))] pt-3">
          <Face src={user?.avatar} name={user?.fullName || user?.username || ""} />
          <textarea
            ref={input}
            value={text}
            rows={1}
            maxLength={500}
            onChange={(e) => {
              setText(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height = `${Math.min(e.target.scrollHeight, 110)}px`;
            }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder={L("Andika maoni…", "Add a comment…")}
            aria-label={L("Andika maoni", "Write a comment")}
            className="max-h-[110px] min-h-11 flex-1 resize-none rounded-[22px] border border-border bg-background px-4 py-2.5 text-[16px] leading-snug outline-none focus:border-brand"
          />
          <button
            type="button"
            onClick={send}
            disabled={!text.trim()}
            aria-label={L("Tuma", "Send")}
            className={cn("press grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors", text.trim() ? "bg-brand text-white" : "bg-muted text-muted-foreground")}
          >
            <Send className="h-[18px] w-[18px]" />
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default CommentsSheet;
