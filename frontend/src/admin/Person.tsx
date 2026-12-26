import { Back, ButtonAway, Card, Face, Hint, Lines, Load, Note, Row } from "@/app/kit";
import { prettyPhone } from "@/lib/api";
import { acreText, useL } from "@/lib/l";
import { formatTZS } from "@/lib/utils";
import { useParams } from "react-router-dom";
import { fmtDate, useAdminQuery } from "./lib";
import type { User } from "@/context/AuthContext";

type Profile = {
  user: User & { isActive: boolean; isStaff: boolean; phoneVerified: boolean; lastLogin: string | null; role?: string; dateJoined?: string };
  farms: { id: number; name: string; place: string; acres: number; crops: string[]; lat: number | null; lng: number | null }[];
  orders: { pk: number; id: string; packageName: string; packageNameEn: string; status: string; acres: number; price: number; farmLocation: string; preferredDate: string }[];
  ordersCount: number;
  paidTotal: number;
  reportsCount: number;
};

const STATUS: Record<string, [string, string]> = {
  inasubiri: ["Inasubiri kuthibitishwa", "Waiting for us"], imethibitishwa: ["Inasubiri malipo", "Awaiting payment"], imepangwa: ["Imelipwa", "Paid"],
  inachakatwa: ["Ripoti inaandaliwa", "Report in progress"], imekamilika: ["Imekamilika", "Done"], imeghairiwa: ["Imeghairiwa", "Cancelled"],
};

/** One person: who they are, their farms and everything they have ordered. Opened from any name in the admin. */
export const Person = () => {
  const { id } = useParams();
  const { L, lang, day } = useL();
  const q = useAdminQuery<Profile>(`/admin/users/${id}/profile/`);
  return (
    <>
      <Back title={q.data?.user.fullName ?? L("Mkulima", "Farmer")} />
      <Load q={q}>
        {(d) => (
          <>
            <Card className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <Face src={d.user.avatar} name={d.user.fullName} className="h-16 w-16 text-[22px]" />
                <div className="min-w-0">
                  <h2 className="truncate text-xl font-semibold">{d.user.fullName}</h2>
                  <Hint>@{d.user.username}{d.user.isStaff ? ` · ${L("Timu", "Team")}` : ""}{!d.user.isActive ? ` · ${L("Imezimwa", "Switched off")}` : ""}</Hint>
                </div>
              </div>
              <Lines rows={[
                { k: L("Simu", "Phone"), v: `${prettyPhone(d.user.phone)}${d.user.phoneVerified ? "" : ` (${L("haijahakikiwa", "not verified")})`}` },
                { k: L("Mkoa", "Region"), v: d.user.region || "-" },
                { k: L("Alijiunga", "Joined"), v: d.user.dateJoined ? fmtDate(d.user.dateJoined) : "-" },
                { k: L("Mara ya mwisho", "Last seen"), v: fmtDate(d.user.lastLogin) },
                { k: L("Oda", "Orders"), v: String(d.ordersCount) },
                { k: L("Amelipa jumla", "Paid in total"), v: formatTZS(d.paidTotal) },
                { k: L("Ripoti", "Reports"), v: String(d.reportsCount) },
              ]} />
              <ButtonAway small look="soft" href={`tel:${d.user.phone}`}>{L("Piga simu", "Call")} {prettyPhone(d.user.phone)}</ButtonAway>
            </Card>

            <h3 className="mt-2 text-[17px] font-semibold">{L("Mashamba", "Farms")}</h3>
            {d.farms.length === 0 ? <Note>{L("Bado hajaongeza shamba.", "No farm added yet.")}</Note> : (
              <div className="flex flex-col gap-3">
                {d.farms.map((f) => (
                  <Card key={f.id} className="flex flex-col gap-1">
                    <p className="font-semibold">{f.name}</p>
                    <Hint>{[f.place, acreText(f.acres, lang)].filter(Boolean).join(", ")}</Hint>
                    {f.crops.length > 0 && <Hint>{f.crops.join(", ")}</Hint>}
                  </Card>
                ))}
              </div>
            )}

            <h3 className="mt-2 text-[17px] font-semibold">{L("Oda", "Orders")}</h3>
            {d.orders.length === 0 ? <Note>{L("Bado hajaagiza huduma.", "No orders yet.")}</Note> : (
              <div className="flex flex-col gap-3">
                {d.orders.map((o) => (
                  <Row key={o.pk} to={`/admin/oda/${o.pk}`} title={`${L(o.packageName, o.packageNameEn || o.packageName)}, ${o.farmLocation}`} sub={`${o.id}. ${L(...STATUS[o.status] ?? [o.status, o.status])}`} end={<span className="text-[13px] font-semibold">{day(o.preferredDate)}</span>} />
                ))}
              </div>
            )}
          </>
        )}
      </Load>
    </>
  );
};
