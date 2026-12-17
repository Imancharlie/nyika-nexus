import { useState } from "react";
import { MessageCircle, UserPlus } from "lucide-react";
import { Back, Button, Card, Chips, Face, Field, Hint, Load, Note, fieldClass } from "@/app/kit";
import { Confirm } from "@/app/Confirm";
import { useAuth } from "@/context/AuthContext";
import { useL } from "@/lib/l";
import { prettyPhone } from "@/lib/api";
import { adminApi, useAdminList, useAdminMutation } from "./lib";

type U = { id: number; fullName: string; phone: string; isStaff: boolean; role: string; avatar?: string };

const ROLES = [
  ["manager", "Meneja", "Manager", "Anaona na kubadilisha kila kitu, pamoja na bei, funguo na timu.", "Sees and changes everything, including prices, keys and the team."],
  ["agronomist", "Mtaalamu wa kilimo", "Agronomist", "Makala, bidhaa za kunyunyizia, ripoti na maswali ya wakulima. Anakagua makala.", "Articles, spray products, reports and farmers' questions. Checks articles."],
  ["pilot", "Rubani", "Pilot", "Oda za shambani, kampeni, safari za pamoja na kupakia ripoti.", "Field orders, campaigns, shared trips and uploading reports."],
  ["finance", "Fedha", "Finance", "Kuhakiki malipo na oda za duka.", "Checking payments and shop orders."],
] as const;

/** Who is on the team and what each person may do. */
const Team = () => {
  const { L } = useL();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<string>("pilot");
  const [drop, setDrop] = useState<U | null>(null);
  const team = useAdminList<U>("/admin/users/", { is_staff: true });
  const found = useAdminList<U>("/admin/users/", { search: search.trim() });
  const set = useAdminMutation((p: { id: number; isStaff: boolean; role?: string }) => adminApi.patch(`/admin/users/${p.id}/`, p), L("Imehifadhiwa", "Saved"));
  const people = (found.data?.results ?? []).filter((u) => !u.isStaff).slice(0, 5);
  const invite = `${location.origin}/jisajili`;
  const wa = `https://wa.me/?text=${encodeURIComponent(L(`Karibu kwenye timu ya Agrimika. Jisajili hapa kwa namba yako ya simu: ${invite}`, `Welcome to the Agrimika team. Sign up here with your phone number: ${invite}`))}`;

  return (
    <>
      <Back to="/admin" title={L("Wanatimu", "Team")} />
      <Hint>{L("Kila mwanatimu anaona kazi zake tu. Jukumu linaamua anachoweza kubadilisha.", "Each member sees only their own work. The role decides what they can change.")}</Hint>
      <Load q={team}>
        {(d) => (
          <div className="flex flex-col gap-3">
            {d.results.map((u) => {
              const me = u.id === user?.id;
              const current = ROLES.find(([v]) => v === u.role);
              return (
                <Card key={u.id} className="flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <Face src={u.avatar} name={u.fullName} />
                    <div className="min-w-0 flex-1"><p className="truncate font-semibold">{u.fullName}{me && <span className="ml-2 rounded-full bg-brand-tint px-2 py-0.5 text-[11px] font-bold text-brand">{L("Wewe", "You")}</span>}</p><p className="text-[12.5px] text-muted-foreground">{prettyPhone(u.phone)}</p></div>
                    {!me && <button type="button" className="min-h-11 px-1 text-sm font-bold text-alert" onClick={() => setDrop(u)}>{L("Ondoa", "Remove")}</button>}
                  </div>
                  <Chips label={L("Jukumu", "Role")} value={u.role} onChange={(v: string) => !me && set.mutate({ id: u.id, isStaff: true, role: v })} options={ROLES.map(([v, a, b]) => ({ v, label: L(a, b) }))} />
                  {current && <Hint>{L(current[3], current[4])}{me && ` ${L("Huwezi kubadilisha jukumu lako mwenyewe.", "You cannot change your own role.")}`}</Hint>}
                </Card>
              );
            })}
          </div>
        )}
      </Load>

      <h2 className="mt-3 flex items-center gap-2 text-[17px] font-semibold"><UserPlus className="h-5 w-5 text-brand" /> {L("Ongeza mwanatimu", "Add a team member")}</h2>
      <Card className="flex flex-col gap-3">
        <Chips label={L("Jukumu atakalopewa", "Role to give")} value={role} onChange={setRole} options={ROLES.map(([v, a, b]) => ({ v, label: L(a, b) }))} />
        <Hint>{L(ROLES.find(([v]) => v === role)![3], ROLES.find(([v]) => v === role)![4])}</Hint>
        <Field label={L("Tafuta kwa jina au namba ya simu", "Search by name or phone number")}><input className={fieldClass} inputMode="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="07XX XXX XXX" /></Field>
        {search.trim().length > 2 && people.map((u) => (
          <div key={u.id} className="flex items-center gap-3 rounded-2xl bg-inset p-3">
            <Face src={u.avatar} name={u.fullName} className="h-10 w-10" />
            <div className="min-w-0 flex-1"><p className="truncate font-semibold">{u.fullName}</p><p className="text-[12.5px] text-muted-foreground">{prettyPhone(u.phone)}</p></div>
            <Button small busy={set.isPending} onClick={() => set.mutate({ id: u.id, isStaff: true, role }, { onSuccess: () => setSearch("") })}>{L("Ongeza", "Add")}</Button>
          </div>
        ))}
        {search.trim().length > 2 && !found.isFetching && people.length === 0 && (
          <Note>
            {L("Hakuna mtu mwenye jina au namba hiyo. Mtu lazima awe amejisajili kwenye Agrimika kwanza.", "No one has that name or number. The person must sign up on Agrimika first.")}
            <a href={wa} target="_blank" rel="noopener noreferrer" className="mt-2 flex min-h-11 items-center gap-2 font-bold text-brand"><MessageCircle className="h-5 w-5" /> {L("Mwalike kwa WhatsApp", "Invite on WhatsApp")}</a>
          </Note>
        )}
      </Card>

      <Confirm open={!!drop} onClose={() => setDrop(null)} title={L("Kumwondoa kwenye timu?", "Remove from the team?")}
        text={drop ? L(`${drop.fullName} hataweza tena kuingia kwenye sehemu ya timu. Akaunti yake ya mkulima inabaki.`, `${drop.fullName} will no longer reach the team area. Their farmer account stays.`) : ""}
        yes={L("Ndiyo, mwondoe", "Yes, remove")} onYes={() => { if (drop) set.mutate({ id: drop.id, isStaff: false }); setDrop(null); }} />
    </>
  );
};
export default Team;
