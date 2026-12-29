import { Suspense, useEffect, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigationType } from "react-router-dom";
import { Bell, GraduationCap, Home, MessageCircle, SlidersHorizontal, Sprout, Users } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/i18n/LanguageContext";
import { useConfig } from "@/hooks/useField";
import { useUnreadCount } from "@/hooks/useApi";
import { api } from "@/lib/api";
import Sidebar from "./Sidebar";
import { keepPush } from "@/lib/push";
import { useL } from "@/lib/l";
import { cn } from "@/lib/utils";
import { Face, Loading } from "@/app/kit";
import { DroneIcon } from "@/app/icons";
import PullToRefresh from "@/app/PullToRefresh";
import type { User } from "@/context/AuthContext";
import "./dash.css";

const TABS = ["/", "/mkulima", "/huduma", "/post", "/jifunze", "/shamba", "/admin"];

const AppLayout = () => {
  const { user, setUser } = useAuth();
  const { lang, setLang } = useLanguage();
  const { L } = useL();
  const { data: config } = useConfig();
  const unread = useUnreadCount();
  const { pathname } = useLocation();
  const navType = useNavigationType();
  const team = !!user?.isStaff;
  const chat = pathname.startsWith("/mshauri");
  const main = TABS.includes(pathname);

  useEffect(() => {
    document.documentElement.classList.toggle("is-team", team);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#f1f2f3");
    return () => document.documentElement.classList.remove("is-team");
  }, [team]);

  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  useEffect(() => {
    document.documentElement.classList.add("app-shell");
    return () => document.documentElement.classList.remove("app-shell");
  }, []);

  useEffect(() => {
    if (config?.pushKey) void keepPush(config.pushKey);
  }, [config?.pushKey, user?.id]);

  if (!user) return null;

  const tabs = [
    { to: "/", label: L("Nyumbani", "Home"), icon: Home },
    { to: "/huduma", label: L("Huduma", "Services"), icon: DroneIcon },
    { to: "/post", label: L("Jamii", "Community"), icon: Users },
    { to: "/jifunze", label: "Agrilearn", icon: GraduationCap },
    team
      ? { to: "/admin", label: L("Simamia", "Manage"), icon: SlidersHorizontal }
      : { to: "/shamba", label: L("Shamba", "My Farm"), icon: Sprout },
  ];

  const withSidebar = (children: ReactNode) => <><Sidebar tabs={tabs} team={team} advisor={!!config?.advisorEnabled} />{children}</>;

  if (chat)
    return withSidebar(
      <div className="dash is-chat lg:pl-[264px]">
        <div className="main"><main className="content"><Suspense fallback={<Loading />}><Outlet /></Suspense></main></div>
      </div>,
    );

  const other = lang === "sw" ? "en" : "sw";
  const switchLang = () => {
    setLang(other);
    setUser({ ...user, language: other });
    void api.patch<User>("/auth/me/", { language: other }).catch(() => undefined);
  };

  const iconBtn = "relative grid h-12 w-12 shrink-0 place-items-center rounded-full bg-card text-ink";

  return withSidebar(
    <div className="dash lg:pl-[264px]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-ink focus:px-4 focus:py-3 focus:text-white">
        {L("Ruka hadi maudhui", "Skip to content")}
      </a>
      <header className={cn("sticky top-0 z-30 bg-background/95 backdrop-blur", !main && "hidden lg:block")}>
        <div className="mx-auto flex w-full max-w-5xl items-center justify-end gap-2 px-4 pb-2 pt-[calc(.5rem+env(safe-area-inset-top))] lg:px-8 lg:pt-3">
          <Link to="/" className="flex min-h-12 min-w-0 flex-1 items-center gap-2 lg:hidden">
            <img src="/brand/mark-color.png" alt="" className="h-8 w-auto" />
            <span className="text-[21px] font-bold tracking-tight">Agrimika</span>
          </Link>
          <button type="button" lang={other} onClick={switchLang} aria-label={other === "en" ? "Switch to English" : "Badili kwa Kiswahili"} className="min-h-12 min-w-11 text-sm font-bold text-brand">
            {other.toUpperCase()}
          </button>
          <Link to="/taarifa" className={iconBtn} aria-label={unread ? L(`Taarifa, ${unread} mpya`, `Notifications, ${unread} new`) : L("Taarifa", "Notifications")}>
            <Bell className="h-[22px] w-[22px]" strokeWidth={1.7} />
            {unread > 0 && (
              <span aria-hidden="true" className="absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-background bg-alert px-0.5 text-[10px] font-bold leading-none text-white">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </Link>
          <Link to="/wasifu" aria-label={L("Akaunti yangu", "My account")} className="rounded-full">
            <Face src={user.avatar} name={user.fullName || user.username} />
          </Link>
        </div>
      </header>

      <main id="main" className={cn("mx-auto flex w-full max-w-5xl flex-col gap-3.5 overflow-x-clip px-4 lg:px-8 [&>*]:min-w-0 pb-[calc(112px+env(safe-area-inset-bottom))] lg:pb-16", main ? "pt-2" : "pt-[calc(.75rem+env(safe-area-inset-top))] lg:pt-4")}>
        <div key={pathname} className={cn("flex flex-col gap-3.5 [&>*]:min-w-0", main ? "page-tab" : navType === "POP" ? "page-pop" : "page-push")}>
          <Suspense fallback={<Loading />}><Outlet /></Suspense>
        </div>
      </main>
      <PullToRefresh />

      {!team && main && config?.advisorEnabled && (
        <Link to="/mshauri" className="fixed bottom-[calc(88px+env(safe-area-inset-bottom))] right-4 z-30 flex min-h-12 items-center gap-2 rounded-full bg-ink px-4 text-[15px] font-bold text-white shadow-lg lg:hidden">
          <MessageCircle className="h-5 w-5" strokeWidth={1.8} /> {L("Uliza", "Ask")}
        </Link>
      )}

      <nav aria-label={L("Kurasa kuu", "Main pages")} className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="mx-auto flex max-w-lg">
          {tabs.map(({ to, label, icon: Icon }) => (
            <li key={to} className="min-w-0 flex-1">
              <NavLink to={to} end={to === "/"} onClick={() => navigator.vibrate?.(6)} className={({ isActive }) => cn("press flex h-[70px] flex-col items-center justify-center gap-1 text-[11px] font-semibold tracking-[-.02em]", isActive ? "text-brand" : "text-muted-foreground")}>
                {({ isActive }) => (
                  <>
                    <span className={cn("grid h-8 w-14 place-items-center rounded-full transition-colors duration-200", isActive && "nav-pop bg-brand-tint")}>
                      <Icon className="h-[23px] w-[23px]" strokeWidth={1.7} />
                    </span>
                    <span className="w-full truncate text-center">{label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>,
  );
};

export default AppLayout;
