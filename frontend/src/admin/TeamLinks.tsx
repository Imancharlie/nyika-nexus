import { SideGroup, SideLink } from "@/layouts/Sidebar";
import { useManageMenu } from "./menu";

/** The Manage menu in the sidebar. Services and articles already have a link of their own above it. */
const TeamLinks = () => (
  <>
    {useManageMenu().map((g) => (
      <SideGroup key={g.title} title={g.title}>
        {g.rows.filter((r) => r.to.startsWith("/admin/")).map((r) => <SideLink key={r.to} to={r.to} icon={r.icon} label={r.label} count={r.end} />)}
      </SideGroup>
    ))}
  </>
);
export default TeamLinks;
