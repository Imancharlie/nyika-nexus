import { useState } from "react";
import { useServiceRequests } from "@/hooks/useApi";
import { useL } from "@/lib/l";
import { Back, ButtonLink, Chips, Load, Note } from "@/app/kit";
import { OrderCard } from "@/app/orders";
import { DroneIcon } from "@/app/icons";

const Oda = () => {
  const { L } = useL();
  const q = useServiceRequests();
  const [tab, setTab] = useState<"live" | "done">("live");
  return (
    <>
      <Back to="/huduma" title={L("Oda zangu", "My orders")} />
      <Chips label={L("Oda", "Orders")} value={tab} onChange={setTab} options={[{ v: "live", label: L("Zinazoendelea", "Ongoing") }, { v: "done", label: L("Zilizokamilika", "Finished") }]} />
      <Load q={q}>
        {(list) => {
          const shown = list.filter((o) => (["imekamilika", "imeghairiwa"].includes(o.status) ? "done" : "live") === tab);
          return shown.length === 0 ? <Note>{tab === "live" ? L("Hakuna oda inayoendelea.", "No ongoing orders.") : L("Hakuna oda iliyokamilika bado.", "Nothing finished yet.")}</Note> : <div className="flex flex-col gap-3">{shown.map((o) => <OrderCard key={o.pk} o={o} />)}</div>;
        }}
      </Load>
      <ButtonLink to="/huduma"><DroneIcon /> {L("Agiza huduma", "Order a service")}</ButtonLink>
    </>
  );
};
export default Oda;
