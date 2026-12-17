import { useState } from "react";
import { Back, Chips, Field, Hint, Load, Row, fieldClass } from "@/app/kit";
import { useL } from "@/lib/l";
import { prettyPhone } from "@/lib/api";
import { adminApi, useAdminList, useAdminMutation } from "./lib";

type U = { id: number; fullName: string; phone: string; isStaff: boolean; role: string };
const ROLES = [["manager", "Meneja", "Manager"], ["agronomist", "Mtaalamu wa kilimo", "Agronomist"], ["pilot", "Rubani", "Pilot"], ["finance", "Fedha", "Finance"]] as const;

const Team = () => {
  const { L } = useL();
  const [search, setSearch] = useState("");
  const team = useAdminList<U>("/admin/users/", { is_staff: true });
  const found = useAdminList<U>("/admin/users/", { search });
  const set = useAdminMutation((p: { id: number; isStaff: boolean; role?: string }) => adminApi.patch(`/admin/users/${p.id}/`, p), L("Imehifadhiwa", "Saved"));
  return (
    <>
      <Back to="/admin" title={L("Wanatimu", "Team")} />
      <Load q={team}>
        {(d) => (
          <div className="flex flex-col gap-3">
            {d.results.map((u) => (
              <div key={u.id} className="flex flex-col gap-2 rounded-[18px] bg-card p-4">
                <div className="flex items-center justify-between"><span className="font-semibold">{u.fullName}</span><button type="button" className="min-h-11 text-sm font-bold text-alert" onClick={() => window.confirm(L("Mwondoe kwenye timu?", "Remove from the team?")) && set.mutate({ id: u.id, isStaff: false })}>{L("Ondoa", "Remove")}</button></div>
                <Chips label={L("Jukumu", "Role")} value={u.role} onChange={(v: string) => set.mutate({ id: u.id, isStaff: true, role: v })} options={ROLES.map(([v, a, b]) => ({ v, label: L(a, b) }))} />
              </div>
            ))}
          </div>
        )}
      </Load>
      <h2 className="mt-2 text-[17px] font-semibold">{L("Ongeza mwanatimu", "Add a team member")}</h2>
      <Field label={L("Tafuta kwa jina au simu", "Search by name or phone")}><input className={fieldClass} value={search} onChange={(e) => setSearch(e.target.value)} /></Field>
      {search.length > 2 && found.data?.results.filter((u) => !u.isStaff).slice(0, 5).map((u) => (
        <Row key={u.id} onClick={() => set.mutate({ id: u.id, isStaff: true, role: "pilot" })} title={u.fullName} sub={prettyPhone(u.phone)} />
      ))}
      <Hint>{L("Anapata jukumu la rubani kwanza. Badilisha juu.", "They start as pilot. Change it above.")}</Hint>
    </>
  );
};
export default Team;
