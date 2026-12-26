import { Face } from "@/app/kit";
import { useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { EyeOff, Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { PersonLink } from "../PersonLink";
import { adminApi, fmtDate, linesToList, listToLines, useAdminList, useAdminMutation } from "../lib";
import { Btn, Field, inputClass, PageTitle, Pill, SearchBox, Table, Td } from "../ui";
import { cn } from "@/lib/utils";
import type { Expert, Group, LearningArticle, LearningCategory, Loan } from "@/types";
import { tr } from "../sw";

const Editor = ({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode }) => (
  <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-3xl">
      <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
      {children}
    </DialogContent>
  </Dialog>
);

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);

// ---------- experts ----------
type ExpertDraft = Omit<Expert, "specialties" | "avatar"> & { specialties: string; isNew: boolean };

const ExpertForm = ({ draft, onDone }: { draft: ExpertDraft; onDone: () => void }) => {
  const [f, setF] = useState(draft);
  const save = useAdminMutation(async (d: ExpertDraft) => {
    const { isNew, ...rest } = d;
    const body = { ...rest, id: d.id || slugify(d.name), specialties: linesToList(d.specialties) };
    return isNew ? adminApi.post("/admin/experts/", body) : adminApi.patch(`/admin/experts/${d.id}/`, body);
  }, "Expert saved");
  const set = (k: keyof ExpertDraft) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => { e.preventDefault(); await save.mutateAsync(f); onDone(); };
  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Name"><input required className={inputClass} value={f.name} onChange={set("name")} /></Field>
        <Field label="Title"><input required className={inputClass} value={f.title} onChange={set("title")} /></Field>
        <Field label="Experience"><input required className={inputClass} value={f.experience} onChange={set("experience")} placeholder="Miaka 8" /></Field>
        <Field label="Location"><input required className={inputClass} value={f.location} onChange={set("location")} /></Field>
        <Field label="Availability"><input required className={inputClass} value={f.availability} onChange={set("availability")} /></Field>
        <Field label="Phone"><input required className={inputClass} value={f.phone} onChange={set("phone")} /></Field>
      </div>
      <Field label="Specialties" hint="One per line"><textarea rows={3} className={inputClass} value={f.specialties} onChange={set("specialties")} /></Field>
      <Field label="Bio"><textarea required rows={3} className={inputClass} value={f.bio} onChange={set("bio")} /></Field>
      <Btn type="submit" disabled={save.isPending} className="w-full">Save expert</Btn>
    </form>
  );
};

const ExpertsTab = () => {
  const { data, isLoading } = useAdminList<Expert>("/admin/experts/");
  const [editing, setEditing] = useState<ExpertDraft | null>(null);
  const remove = useAdminMutation((id: string) => adminApi.delete(`/admin/experts/${id}/`), "Expert removed");
  return (
    <>
      <div className="mb-4 flex justify-end">
        <Btn onClick={() => setEditing({ isNew: true, id: "", name: "", title: "", specialties: "", experience: "", location: "", availability: "", phone: "", bio: "" })}><Plus className="h-4 w-4" /> {tr("New expert")}</Btn>
      </div>
      <Table head={["Expert", "Location", "Phone", ""]} loading={isLoading} empty={!data?.results.length}>
        {data?.results.map((x) => (
          <tr key={x.id} className="cursor-pointer hover:bg-chip/30">
            <Td><div className="flex items-center gap-3"><Face src={x.avatar} name={x.name} className="h-10 w-10 bg-inset text-[13px]" /><div><p className="font-semibold">{x.name}</p><p className="text-xs text-muted-foreground">{x.title}</p></div></div></Td>
            <Td>{x.location}</Td>
            <Td>{x.phone}</Td>
            <Td className="row-actions">
              <div className="flex gap-1">
                <Btn view variant="ghost" onClick={() => setEditing({ ...x, specialties: listToLines(x.specialties), isNew: false })}><Pencil className="h-4 w-4" /></Btn>
                <Btn variant="ghost" onClick={() => confirm(`Remove ${x.name}?`) && remove.mutate(x.id)}><Trash2 className="h-4 w-4" /></Btn>
              </div>
            </Td>
          </tr>
        ))}
      </Table>
      <Editor title={editing?.isNew ? tr("New expert") : tr("Edit expert")} open={!!editing} onClose={() => setEditing(null)}>
        {editing && <ExpertForm draft={editing} onDone={() => setEditing(null)} />}
        {editing && !editing.isNew && (
          <Btn variant="danger" className="mt-3" onClick={() => { if (!confirm(`Remove ${editing.name}?`)) return; remove.mutate(editing.id); setEditing(null); }}>Remove expert</Btn>
        )}
      </Editor>
    </>
  );
};

// ---------- loans ----------
type LoanDraft = Omit<Loan, "requirements"> & { requirements: string; isNew: boolean };

const LoanForm = ({ draft, onDone }: { draft: LoanDraft; onDone: () => void }) => {
  const [f, setF] = useState(draft);
  const save = useAdminMutation(async (d: LoanDraft) => {
    const { isNew, ...rest } = d;
    const body = { ...rest, id: d.id || slugify(`${d.institution}-${d.loanType}`), requirements: linesToList(d.requirements) };
    return isNew ? adminApi.post("/admin/loans/", body) : adminApi.patch(`/admin/loans/${d.id}/`, body);
  }, "Loan saved");
  const set = (k: keyof LoanDraft) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => { e.preventDefault(); await save.mutateAsync(f); onDone(); };
  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Institution"><input required className={inputClass} value={f.institution} onChange={set("institution")} /></Field>
        <Field label="Loan type"><input required className={inputClass} value={f.loanType} onChange={set("loanType")} /></Field>
        <Field label="Amount"><input required className={inputClass} value={f.amount} onChange={set("amount")} placeholder="TZS 500,000 – 5,000,000" /></Field>
        <Field label="Repayment"><input required className={inputClass} value={f.repayment} onChange={set("repayment")} /></Field>
      </div>
      <Field label="Requirements" hint="One per line"><textarea rows={3} className={inputClass} value={f.requirements} onChange={set("requirements")} /></Field>
      <Field label="How to apply"><textarea required rows={3} className={inputClass} value={f.howToApply} onChange={set("howToApply")} /></Field>
      <Field label="Button">
        <select className={inputClass} value={f.cta} onChange={set("cta")}><option value="omba">Omba (apply)</option><option value="jifunze">Jifunze (learn more)</option></select>
      </Field>
      <Btn type="submit" disabled={save.isPending} className="w-full">Save loan</Btn>
    </form>
  );
};

const LoansTab = () => {
  const { data, isLoading } = useAdminList<Loan>("/admin/loans/");
  const [editing, setEditing] = useState<LoanDraft | null>(null);
  const remove = useAdminMutation((id: string) => adminApi.delete(`/admin/loans/${id}/`), "Loan removed");
  return (
    <>
      <div className="mb-4 flex justify-end">
        <Btn onClick={() => setEditing({ isNew: true, id: "", institution: "", loanType: "", amount: "", requirements: "", repayment: "", howToApply: "", cta: "omba" })}><Plus className="h-4 w-4" /> {tr("New loan")}</Btn>
      </div>
      <Table head={["Institution", "Type", "Amount", ""]} loading={isLoading} empty={!data?.results.length}>
        {data?.results.map((l) => (
          <tr key={l.id} className="cursor-pointer hover:bg-chip/30">
            <Td className="font-semibold">{l.institution}</Td>
            <Td>{l.loanType}</Td>
            <Td>{l.amount}</Td>
            <Td className="row-actions">
              <div className="flex gap-1">
                <Btn view variant="ghost" onClick={() => setEditing({ ...l, requirements: listToLines(l.requirements), isNew: false })}><Pencil className="h-4 w-4" /></Btn>
                <Btn variant="ghost" onClick={() => confirm(`Remove ${l.institution}?`) && remove.mutate(l.id)}><Trash2 className="h-4 w-4" /></Btn>
              </div>
            </Td>
          </tr>
        ))}
      </Table>
      <Editor title={editing?.isNew ? tr("New loan") : tr("Edit loan")} open={!!editing} onClose={() => setEditing(null)}>
        {editing && <LoanForm draft={editing} onDone={() => setEditing(null)} />}
        {editing && !editing.isNew && (
          <Btn variant="danger" className="mt-3" onClick={() => { if (!confirm(`Remove ${editing.institution}?`)) return; remove.mutate(editing.id); setEditing(null); }}>Remove loan</Btn>
        )}
      </Editor>
    </>
  );
};

// ---------- groups ----------
const GroupsTab = () => {
  const { data, isLoading } = useAdminList<Group>("/admin/groups/");
  const [open, setOpen] = useState<Group | null>(null);
  const update = useAdminMutation(({ id, active }: { id: number; active: boolean }) => adminApi.patch(`/admin/groups/${id}/`, { active }), "Group updated");
  const remove = useAdminMutation((id: number) => adminApi.delete(`/admin/groups/${id}/`), "Group deleted");
  return (
    <>
    <Table head={["Group", "Region", "Members", "Visible", ""]} loading={isLoading} empty={!data?.results.length}>
      {data?.results.map((g) => (
        <tr key={g.id} className="cursor-pointer hover:bg-chip/30">
          <Td><p className="font-semibold">{g.name}</p><p className="line-clamp-1 text-xs text-muted-foreground">{g.description}</p></Td>
          <Td>{g.region || "—"}</Td>
          <Td className="tabular-nums">{g.membersCount}</Td>
          <Td><Switch checked={g.active} onCheckedChange={(v) => update.mutate({ id: g.id, active: v })} /></Td>
          <Td className="row-actions"><Btn view variant="ghost" onClick={() => setOpen(g)}>{tr("View")}</Btn></Td>
        </tr>
      ))}
    </Table>
    <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
      <DialogContent className="max-w-sm rounded-3xl">
        <DialogHeader><DialogTitle>{open?.name}</DialogTitle></DialogHeader>
        {open && (
          <div className="space-y-3 text-sm">
            <p className="text-muted-foreground">{open.description}</p>
            <p>{open.region || "—"} · {open.membersCount} members</p>
            <Btn variant="danger" onClick={() => { if (!confirm(`Delete ${open.name} and all its posts?`)) return; remove.mutate(open.id); setOpen(null); }}>Delete group</Btn>
          </div>
        )}
      </DialogContent>
    </Dialog>
    </>
  );
};

// ---------- posts ----------
type AdminPost = { id: number; author: { id: number; name: string; phone: string }; text: string; hidden: boolean; likes: number; commentsCount: number; groupName: string | null; createdAt: string };

const PostsTab = () => {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<AdminPost | null>(null);
  const { data, isLoading } = useAdminList<AdminPost>("/admin/posts/", { search });
  const update = useAdminMutation(({ id, hidden }: { id: number; hidden: boolean }) => adminApi.patch(`/admin/posts/${id}/`, { hidden }), "Post updated");
  const remove = useAdminMutation((id: number) => adminApi.delete(`/admin/posts/${id}/`), "Post deleted");
  return (
    <>
      <div className="mb-4"><SearchBox value={search} onChange={setSearch} placeholder="Search post text or author" /></div>
      <Table head={["Post", "Author", "Engagement", "Posted", ""]} loading={isLoading} empty={!data?.results.length}>
        {data?.results.map((p) => (
          <tr key={p.id} className={cn("cursor-pointer hover:bg-chip/30", p.hidden && "opacity-60")}>
            <Td className="max-w-md">
              <p className="line-clamp-2">{p.text}</p>
              <div className="mt-1 flex gap-1">{p.groupName && <Pill tone="blue">{p.groupName}</Pill>}{p.hidden && <Pill tone="red">hidden</Pill>}</div>
            </Td>
            <Td><PersonLink id={p.author.id}>{p.author.name}</PersonLink></Td>
            <Td className="whitespace-nowrap text-muted-foreground">❤ {p.likes} · 💬 {p.commentsCount}</Td>
            <Td className="whitespace-nowrap text-muted-foreground">{fmtDate(p.createdAt)}</Td>
            <Td className="row-actions">
              <Btn view variant="ghost" onClick={() => setOpen(p)}>{tr("View")}</Btn>
            </Td>
          </tr>
        ))}
      </Table>
      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-w-md rounded-3xl">
          <DialogHeader><DialogTitle>{open?.author.name}</DialogTitle></DialogHeader>
          {open && (
            <div className="space-y-3 text-sm">
              <p className="whitespace-pre-line">{open.text}</p>
              <p className="text-muted-foreground">{open.likes} likes · {open.commentsCount} comments{open.groupName ? ` · ${open.groupName}` : ""}</p>
              <div className="flex flex-wrap gap-2">
                <Btn variant="outline" onClick={() => { update.mutate({ id: open.id, hidden: !open.hidden }); setOpen(null); }}>{open.hidden ? tr("Show post") : tr("Hide post")}</Btn>
                <Btn variant="danger" onClick={() => { if (!confirm("Delete this post?")) return; remove.mutate(open.id); setOpen(null); }}>{tr("Delete")}</Btn>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

const TABS = [
  { id: "experts", label: "Experts", el: <ExpertsTab /> },
  { id: "loans", label: "Loans", el: <LoansTab /> },
  { id: "groups", label: "Groups", el: <GroupsTab /> },
  { id: "posts", label: "Community posts", el: <PostsTab /> },
];

const Content = () => {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.id === params.get("tab")) ?? TABS[0];
  return (
    <div>
      <PageTitle title={tr("Content")} />
      <div className="no-scrollbar mb-5 flex gap-1 overflow-x-auto rounded-full border bg-card p-1">
        {TABS.map((t) => (
          <button key={t.id} type="button" onClick={() => setParams({ tab: t.id })}
            className={cn("shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold", tab.id === t.id ? "bg-forest text-white" : "text-muted-foreground")}>
            {tr(t.label)}
          </button>
        ))}
      </div>
      {tab.el}
    </div>
  );
};

export default Content;
