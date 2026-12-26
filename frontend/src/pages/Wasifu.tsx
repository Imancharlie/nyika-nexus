import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { DroneIcon } from "@/app/icons";
import ImagePreview from "@/components/ImagePreview";
import {
  Heart,
  LifeBuoy,
  LogOut,
  MessageCircle,
  MoreHorizontal,
  PenSquare,
  Send,
  Settings,
  Smartphone,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn, timeAgo } from "@/lib/utils";
import { prettyPhone } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/i18n/LanguageContext";
import { useInstall } from "@/lib/install";
import { useL } from "@/lib/l";
import { ButtonLink, Card, Loading, Round, Row } from "@/app/kit";
import { OrderCard } from "@/app/orders";
import { AppleSteps } from "@/app/Prompts";
import { PhotoEditor } from "@/app/PhotoEditor";
import type { Post } from "@/types";
import {
  useConsultations,
  usePostActions,
  usePosts,
  useServiceRequests,
} from "@/hooks/useApi";

const ProfilePost = ({ post }: { post: Post }) => {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const { like, comment, remove, removeComment } = usePostActions();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [liked, setLiked] = useState(post.liked);
  const [likes, setLikes] = useState(post.likes);

  useEffect(() => {
    setLiked(post.liked);
    setLikes(post.likes);
  }, [post.id, post.liked, post.likes]);

  const tapLike = () => {
    setLiked((value) => {
      setLikes((count) => count + (value ? -1 : 1));
      return !value;
    });
    like.mutate(post.id);
  };

  const send = () => {
    const body = text.trim();
    if (!body) return;
    comment.mutate({ id: post.id, text: body });
    setText("");
    setOpen(true);
  };

  return (
    <article className="rounded-2xl border border-border/70 bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs text-muted-foreground">{timeAgo(post.createdAt, lang)}</p>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground">
              <MoreHorizontal className="h-5 w-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => {
                if (!window.confirm(t("c.delete_post_q"))) return;
                remove.mutate(post.id);
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              {t("c.delete_post")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <p className="mt-1 whitespace-pre-line text-sm">{post.text}</p>
      {post.image && (
        <ImagePreview src={post.image} className="mt-2 max-h-60 w-full rounded-xl object-cover" />
      )}
      {post.video && (
        <video src={post.video} controls playsInline className="mt-2 max-h-60 w-full rounded-xl bg-black" />
      )}
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={tapLike}
          className={cn("inline-flex items-center gap-1.5 text-base font-semibold", liked ? "text-red-500" : "text-foreground")}
        >
          <Heart className={cn("h-7 w-7", liked && "fill-current")} />
          {likes}
        </button>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="inline-flex items-center gap-1.5 text-base font-semibold"
        >
          <MessageCircle className="h-7 w-7" />
          {post.comments.length}
        </button>
      </div>
      {open && (
        <div className="mt-3 space-y-3 border-t pt-3">
          {post.comments.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("c.no_comments")}</p>
          )}
          {post.comments.map((item) => (
            <div key={item.id} className="flex gap-2">
              <Avatar className="h-8 w-8 border">
                <AvatarImage src={item.avatar} alt={item.author} />
                <AvatarFallback>{item.author.slice(0, 2)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <span className="font-semibold">{item.author}</span> {item.text}
                </p>
                <p className="text-xs text-muted-foreground">
                  {item.createdAt ? timeAgo(item.createdAt, lang) : item.time}
                  {user?.id === item.authorId && (
                    <button
                      type="button"
                      className="ml-3 font-semibold text-destructive"
                      onClick={() => removeComment.mutate({ postId: post.id, commentId: item.id })}
                    >
                      {t("c.delete_comment")}
                    </button>
                  )}
                </p>
              </div>
            </div>
          ))}
          <div className="flex gap-2">
            <Input
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && send()}
              placeholder={t("c.comment_ph")}
              className="rounded-full"
            />
            <Button size="icon" className="h-10 w-10 shrink-0 rounded-full" onClick={send} disabled={!text.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </article>
  );
};

const Wasifu = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const posts = usePosts({ mine: true });
  const services = useServiceRequests();
  const advice = useConsultations();
  const myPosts = posts.data ?? [];
  const serviceRequests = services.data ?? [];
  const consultations = advice.data ?? [];
  const { L } = useL();
  const { how, install } = useInstall();
  const [apple, setApple] = useState(false);

  // Open what the person chose; otherwise the first section that has something in it.
  const ready = !posts.isLoading && !services.isLoading && !advice.isLoading;
  const asked = searchParams.get("tab");
  const firstFilled = serviceRequests.length ? "huduma" : myPosts.length ? "machapisho" : consultations.length ? "ushauri" : "huduma";
  const activeTab = asked === "huduma" || asked === "machapisho" || asked === "ushauri" ? asked : firstFilled;
  const changeTab = (value: string) => setSearchParams({ tab: value }, { replace: true });
  const count = (n: number) => (n > 0 ? ` (${n})` : "");

  const signOut = () => {
    logout();
    navigate("/", { replace: true });
  };

  if (!user) return null;

  const shortcuts = [
    { to: "/lipia", icon: <Wallet strokeWidth={1.7} />, label: L("Lipia", "Pay") },
    { to: "/vikundi", icon: <Users strokeWidth={1.7} />, label: L("Vikundi", "Groups") },
    { to: "/msaada", icon: <LifeBuoy strokeWidth={1.7} />, label: L("Msaada", "Help") },
    { to: "/mipangilio", icon: <Settings strokeWidth={1.7} />, label: L("Mipangilio", "Settings") },
  ];

  return (
    <div className="space-y-5 animate-fade-in">
      <section className="flex flex-col items-center gap-1 pt-1 text-center">
        <PhotoEditor />
        <h1 className="mt-3 text-[26px] font-bold tracking-[-.035em]">{user.fullName}</h1>
        <p className="text-[13px] text-muted-foreground">{prettyPhone(user.phone)}{user.region ? `, ${user.region}` : ""}</p>
      </section>

      <section className="grid grid-cols-2 gap-3">
        {shortcuts.map((x) => (
          <Link key={x.to} to={x.to} className="press flex min-h-[96px] flex-col justify-between rounded-[18px] bg-card p-4">
            <Round>{x.icon}</Round>
            <span className="text-base font-semibold">{x.label}</span>
          </Link>
        ))}
      </section>
      {how !== "none" && (
        <section className="flex flex-col gap-3">
          <Row icon={<Smartphone strokeWidth={1.7} />} title={L("Weka Agrimika kwenye simu", "Put Agrimika on your phone")} onClick={() => (how === "button" ? void install() : setApple(!apple))} />
          {apple && how === "apple" && <Card><AppleSteps /></Card>}
        </section>
      )}

      {!ready ? <Loading /> : (
        <Tabs value={activeTab} onValueChange={changeTab}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="huduma" className="px-1 text-xs">{t("prof.tab_services")}{count(serviceRequests.length)}</TabsTrigger>
            <TabsTrigger value="machapisho" className="px-1 text-xs">{t("prof.tab_posts")}{count(myPosts.length)}</TabsTrigger>
            <TabsTrigger value="ushauri" className="px-1 text-xs">{t("prof.tab_advice")}{count(consultations.length)}</TabsTrigger>
          </TabsList>

          <TabsContent value="huduma" className="mt-4 space-y-3">
            {serviceRequests.length === 0 ? (
              <EmptyState text={t("prof.no_services")} action={<ButtonLink to="/huduma" small className="mt-3"><DroneIcon /> {L("Agiza huduma", "Order a service")}</ButtonLink>} />
            ) : (
              serviceRequests.map((request) => <OrderCard key={request.pk} o={request} />)
            )}
          </TabsContent>

          <TabsContent value="machapisho" className="mt-4 space-y-4">
            {myPosts.length === 0 ? (
              <EmptyState
                text={t("prof.no_posts")}
                action={<ButtonLink to="/post/unda" small className="mt-3"><PenSquare className="h-4 w-4" /> {t("post.publish")}</ButtonLink>}
              />
            ) : (
              myPosts.map((post) => <ProfilePost key={post.id} post={post} />)
            )}
          </TabsContent>

          <TabsContent value="ushauri" className="mt-4 space-y-3">
            {consultations.length === 0 ? (
              <EmptyState text={t("prof.no_advice")} action={<ButtonLink to="/ushauri" small className="mt-3">{t("prof.ask")}</ButtonLink>} />
            ) : (
              consultations.map((item) => (
                <article key={item.id} className="rounded-2xl border border-border/70 bg-card p-4">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-primary">{item.cropType}</span>
                    <span className={item.status === "inajibiwa" ? "text-xs font-medium text-primary" : "text-xs font-medium text-amber-600"}>
                      {item.status === "inajibiwa" ? t("prof.answered") : t("prof.waiting")}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">{item.problem}</p>
                  {item.reply && (
                    <div className="mt-2 rounded-xl bg-primary/5 p-3 text-sm">
                      <p className="mb-1 text-xs font-bold text-primary">{item.expertName}</p>
                      {item.reply}
                    </div>
                  )}
                </article>
              ))
            )}
          </TabsContent>
        </Tabs>
      )}

      <button
        type="button"
        onClick={signOut}
        className="press flex w-full items-center justify-center gap-2 rounded-2xl border border-destructive/30 px-4 py-3.5 text-sm font-semibold text-destructive hover:bg-destructive/5"
      >
        <LogOut className="h-4 w-4" /> {t("common.logout")}
      </button>
    </div>
  );
};

const EmptyState = ({ text, action }: { text: string; action?: React.ReactNode }) => (
  <div className="rounded-2xl border border-dashed border-border p-6 text-center">
    <p className="text-sm text-muted-foreground">{text}</p>
    {action}
  </div>
);

export default Wasifu;
