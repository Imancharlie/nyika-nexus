import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Back, Button, Card, Chips, Hint, Load, Note } from "@/app/kit";
import { useL } from "@/lib/l";
import { fetchFile, prettyPhone } from "@/lib/api";
import { formatTZS } from "@/lib/utils";
import { PersonLink } from "./PersonLink";
import { adminApi, fmtDate, useAdminList, useAdminMutation } from "./lib";
import type { Payment } from "@/types";

type Row = Payment & { customer: { id: number; name: string; phone: string }; providerReference: string; providerMessage: string };

/** The screenshot a farmer sent, fetched with the team's login because it is private. */
const Proof = ({ id }: { id: number }) => {
  const { L } = useL();
  const [url, setUrl] = useState("");
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!open || url) return;
    let gone = "";
    fetchFile(`/admin/payments/${id}/proof/`).then((b) => { gone = URL.createObjectURL(b); setUrl(gone); }).catch(() => setFailed(true));
    return () => { if (gone) URL.revokeObjectURL(gone); };
  }, [open, id, url]);
  return (
    <div className="flex flex-col gap-2">
      <Button small look="soft" onClick={() => setOpen(!open)}>{open ? L("Ficha picha", "Hide the picture") : L("Angalia picha ya muamala", "See the transaction picture")}</Button>
      {open && (failed ? <Hint>{L("Picha haikupatikana.", "The picture could not be loaded.")}</Hint> : url ? <img src={url} alt={L("Picha ya muamala", "Transaction picture")} className="max-h-[420px] w-full rounded-2xl object-contain bg-inset" /> : <Hint>{L("Inapakia…", "Loading…")}</Hint>)}
    </div>
  );
};

/** Payments. Lipa Namba and bank payments wait here until someone has seen the money arrive. */
const Payments = () => {
  const { L } = useL();
  const [status, setStatus] = useState("inasubiri");
  const q = useAdminList<Row>("/admin/payments/", { status });
  const set = useAdminMutation((p: { id: number; to: "mark-paid" | "mark-failed" }) => adminApi.post(`/admin/payments/${p.id}/${p.to}/`), L("Imehifadhiwa", "Saved"));
  const METHOD: Record<string, string> = { mobile: L("Pesa kwa simu", "Mobile money"), lipa: "Lipa Namba", bank: L("Benki", "Bank"), manual: L("Kwa mkono", "By hand") };
  return (
    <>
      <Back to="/admin" title={L("Malipo", "Payments")} />
      <Chips label={L("Hali", "Status")} wrap={false} value={status} onChange={setStatus} options={[{ v: "inasubiri", label: L("Ya kuhakiki", "To check") }, { v: "imelipwa", label: L("Yamelipwa", "Paid") }, { v: "imeshindikana", label: L("Yameshindikana", "Failed") }]} />
      <Load q={q}>
        {(d) => d.results.length === 0 ? <Note>{L("Hakuna malipo hapa.", "No payments here.")}</Note> : (
          <div className="flex flex-col gap-3">
            {d.results.map((p) => (
              <Card key={p.id} className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold"><PersonLink id={p.customer.id}>{p.customer.name}</PersonLink></p>
                    <Hint>{prettyPhone(p.customer.phone)}. {fmtDate(p.createdAt)}</Hint>
                  </div>
                  <span className="whitespace-nowrap text-lg font-bold tabular-nums">{formatTZS(p.amount)}</span>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-inset px-4 py-3">
                  <span className="text-[13px] text-muted-foreground">{p.paidTo || (METHOD[p.method] ?? p.method)}</span>
                  <span className="break-all text-right text-[17px] font-semibold tracking-wide">{p.payerName || p.code || p.providerReference || p.reference}</span>
                </div>
                {p.hasProof && <Proof id={p.id} />}
                {p.providerMessage && <Hint>{p.providerMessage}</Hint>}
                {p.serviceRequestId && <Link to={`/admin/oda/${p.serviceRequestId}`} className="flex min-h-11 items-center text-sm font-bold text-brand">{L("Fungua oda", "Open the order")}</Link>}
                {p.status === "inasubiri" && (
                  <div className="flex gap-2">
                    <Button small className="flex-1" busy={set.isPending} onClick={() => window.confirm(L(`Umeona ${formatTZS(p.amount)} kwenye akaunti?`, `Have you seen ${formatTZS(p.amount)} in the account?`)) && set.mutate({ id: p.id, to: "mark-paid" })}>{L("Pesa imefika", "Money arrived")}</Button>
                    <Button small look="danger" className="flex-1" onClick={() => window.confirm(L("Haijafika? Mkulima ataweza kulipa tena.", "Not arrived? The farmer can pay again.")) && set.mutate({ id: p.id, to: "mark-failed" })}>{L("Haijafika", "Not arrived")}</Button>
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </Load>
    </>
  );
};
export default Payments;
