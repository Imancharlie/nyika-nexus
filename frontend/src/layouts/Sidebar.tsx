import { lazy, Suspense, type ComponentType, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { ListOrdered, MessageCircle, Settings, type LucideProps } from "lucide-react";
import { useServiceRequests } from "@/hooks/useApi";
import { useL } from "@/lib/l";
import { cn } from "@/lib/utils";

const TeamLinks = lazy(() => import("@/admin/TeamLinks"));

export const SideLink = ({ to, icon, label, count, end }: { to: string; icon: ReactNode; label: string; count?: number; end?: boolean }) => (
  <li>
    <NavLink to={to} end={end} className={({ isActive }) => cn("flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold [&_svg]:h-5 [&_svg]:w-5 [&_svg]:shrink-0", isActive ? "bg-brand-tint text-brand-deep" : "text-muted-foreground hover:bg-inset hover:text-ink")}>
      {icon}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {!!count && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-alert px-1.5 text-[11px] font-bold text-white">{count}</span>}
    </NavLink>
  </li>
);

export const SideGroup = ({ title, children }: { title: string; children: ReactNode }) => (
  <div>
    <p className="px-3 pb-1 pt-5 text-[12.5px] text-muted-foreground">{title}</p>
    <ul className="flex flex-col gap-0.5">{children}</ul>
  </div>
);

const FarmerLinks = ({ advisor }: { advisor: boolean }) => {
  const { L } = useL();
  const open = (useServiceRequests().data ?? []).filter((o) => !["imekamilika", "imeghairiwa"].includes(o.status)).length;
  return (
    <SideGroup title={L("Yangu", "Yours")}>
      <SideLink to="/oda" icon={<ListOrdered strokeWidth={1.8} />} label={L("Oda zangu", "My orders")} count={open} />
      {advisor && <SideLink to="/mshauri" icon={<MessageCircle strokeWidth={1.8} />} label={L("Uliza Mshauri", "Ask the advisor")} />}
      <SideLink to="/mipangilio" icon={<Settings strokeWidth={1.8} />} label={L("Mipangilio", "Settings")} />
    </SideGroup>
  );
};

/** The menu on computers. Phones and tablets use the bar at the bottom. */
const Sidebar = ({ tabs, team, advisor }: { tabs: { to: string; label: string; icon: ComponentType<LucideProps> }[]; team: boolean; advisor: boolean }) => {
  const { L } = useL();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-border bg-card lg:flex">
      <Link to="/" className="flex h-20 shrink-0 items-center gap-2.5 px-6">
        <img src="/brand/mark-color.png" alt="" className="h-8 w-auto" />
        <span className="text-[21px] font-bold tracking-tight">Agrimika</span>
        {team && <span className="ml-auto rounded-full bg-brand-tint px-2.5 py-0.5 text-[12px] font-bold text-brand">{L("Timu", "Team")}</span>}
      </Link>
      <nav aria-label={L("Menyu", "Menu")} className="min-h-0 flex-1 overflow-y-auto px-3 pb-6">
        <ul className="flex flex-col gap-0.5">
          {tabs.map(({ to, label, icon: Icon }) => <SideLink key={to} to={to} end={to === "/" || to === "/admin"} icon={<Icon strokeWidth={1.8} />} label={to === "/shamba" ? L("Shamba Langu", "My Farm") : label} />)}
        </ul>
        {team ? <Suspense fallback={null}><TeamLinks /></Suspense> : <FarmerLinks advisor={advisor} />}
      </nav>
    </aside>
  );
};

export default Sidebar;
