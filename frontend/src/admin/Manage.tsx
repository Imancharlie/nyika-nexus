import { useL } from "@/lib/l";
import { Badge, H2, Row, Title } from "@/app/kit";
import { useManageMenu } from "./menu";

const Manage = () => {
  const { L } = useL();
  return (
    <>
      <Title>{L("Simamia", "Manage")}</Title>
      {useManageMenu().map((g) => (
        <div key={g.title} className="flex flex-col gap-3">
          <H2>{g.title}</H2>
          <div className="grid gap-3 lg:grid-cols-2">
            {g.rows.map((r) => <Row key={r.to} to={r.to} icon={r.icon} title={r.label} sub={r.sub && L(r.sub[0], r.sub[1])} end={r.end ? <Badge>{r.end}</Badge> : undefined} />)}
          </div>
        </div>
      ))}
    </>
  );
};
export default Manage;
