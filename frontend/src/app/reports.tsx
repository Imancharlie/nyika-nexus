import { useState } from "react";
import { Download, FileText } from "lucide-react";
import { toast } from "sonner";
import { fetchFile } from "@/lib/api";
import { useL } from "@/lib/l";
import { Row } from "./kit";
import type { FarmReport } from "@/types";

export const KINDS = { soil: ["Udongo", "Soil"], health: ["Afya ya mazao", "Crop health"], spray: ["Kunyunyizia", "Spraying"], map: ["Ramani", "Map"] } as const;

export const downloadReport = async (r: FarmReport, failed: string) => {
  try {
    const blob = await fetchFile(`/reports/${r.id}/file/`);
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: r.fileName || `agrimika-${r.id}` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch {
    toast.error(failed);
  }
};

export const ReportRow = ({ r }: { r: FarmReport }) => {
  const { L, day } = useL();
  return <Row to={`/shamba/ripoti/${r.id}`} icon={<FileText strokeWidth={1.7} />} title={r.title} sub={`${day(r.createdAt)}, ${L(KINDS[r.kind][0], KINDS[r.kind][1])}`} />;
};

export const DownloadButton = ({ r }: { r: FarmReport }) => {
  const { L } = useL();
  const [busy, setBusy] = useState(false);
  if (!r.fileName) return null;
  return (
    <button type="button" disabled={busy} onClick={async () => { setBusy(true); await downloadReport(r, L("Faili halikufunguka. Jaribu tena.", "The file did not open. Try again.")); setBusy(false); }} className="flex min-h-[68px] w-full items-center gap-3 rounded-[18px] bg-card p-4 text-left">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-inset text-brand"><Download className="h-[22px] w-[22px]" /></span>
      <span className="flex flex-col"><span className="font-semibold">{L("Faili halisi", "Original file")}</span><span className="text-[12.5px] text-muted-foreground">{r.fileName}, {Math.max(1, Math.round(r.size / 1024))} KB</span></span>
    </button>
  );
};
