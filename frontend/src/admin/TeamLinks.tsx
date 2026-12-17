import { SideGroup, SideLink } from "@/layouts/Sidebar";
import { Smartphone } from "lucide-react";
import { useL } from "@/lib/l";
import { useManageMenu } from "./menu";

/** The Manage menu in the sidebar. Services and articles already have a link of their own above it. */
const TeamLinks = () => {
  const { L } = useL();
  const groups = useManageMenu();
  return (
  <>
    <SideGroup title={L("Programu", "App")}><SideLink to="/mkulima" icon={<Smartphone strokeWidth={1.8} />} label={L("Programu ya wakulima", "Farmer app")} /></SideGroup>
    {groups.map((g) => (
      <SideGroup key={g.title} title={g.title}>
        {g.rows.filter((r) => r.to.startsWith("/admin/")).map((r) => <SideLink key={r.to} to={r.to} icon={r.icon} label={r.label} count={r.end} />)}
      </SideGroup>
    ))}
  </>
  );
};
export default TeamLinks;
