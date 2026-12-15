"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Activity, CheckCircle2, Gauge, Mail, ShieldCheck, Trash2, UserPlus, Users } from "lucide-react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Field, Input, Progress, Select, Skeleton, Table, Td, Th, Tr } from "@/components/ui/primitives";
import { ConfirmDialog, PageHeader, StatCard } from "@/components/shared";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { cleanLine, fmtDay } from "@/lib/utils";

const INCLUDED = [
  "Every attack module and preset",
  "AI-assisted analysis",
  "HTML, PDF, JSON and CSV reports",
  "5,000-request ceiling per run",
];

export default function Org() {
  const { can, me, reload } = useAuth();
  const o = useApi<any>("/orgs/current");
  const m = useApi<any>("/orgs/members");
  const [name, setName] = useState<string | null>(null);
  const [inv, setInv] = useState({ email: "", role: "member" });
  const [busy, setBusy] = useState(false);
  const [rm, setRm] = useState<any>(null);
  const manage = can("org:manage");

  if (!o.data) return <Skeleton className="h-96" />;
  const { seats: seatInfo, usage } = o.data;
  const org = o.data.organization;
  const seats = typeof seatInfo?.limit === "number" ? seatInfo.limit : null;
  const seatPct = seats ? Math.min(100, Math.round((usage.members / seats) * 100)) : 0;

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    const email = cleanLine(inv.email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error("Enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      await api("/orgs/invitations", { method: "POST", body: { ...inv, email } });
      toast.success(`Invitation sent to ${email}`);
      setInv({ email: "", role: "member" });
      m.reload();
    } catch (x) {
      toast.error((x as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Organization"
        crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Organization" }]}
        description="Workspace capacity, member access and governance. Scanning itself is unmetered — membership seats are the only limit."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Members" value={`${usage.members}${seats ? ` / ${seats}` : ""}`} hint="Seats used in this workspace" icon={Users} />
        <StatCard label="Scans this month" value={usage.assessments} hint="No monthly quota on any workspace" icon={Activity} tone="text-cyan" />
        <StatCard label="Running now" value={usage.running} hint="Queued, running or pausing" icon={Gauge} tone={usage.running ? "text-warning" : undefined} />
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-success" aria-hidden />Open-source scanning</CardTitle>
          <CardDescription>Every authenticated workspace gets the full scanner. Safety comes from per-run budgets, stored evidence and platform-wide capacity — never a monthly scan meter.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
          <ul className="grid gap-2 sm:grid-cols-2">
            {INCLUDED.map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm text-muted-foreground">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
          {seats && (
            <div className="rounded-xl border bg-background/40 p-4">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-medium">Member seats</span>
                <span className="tabular-nums text-muted-foreground">{usage.members} of {seats} used</span>
              </div>
              <Progress value={seatPct} className="mt-2" />
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {seats - usage.members > 0
                  ? `${seats - usage.members} seat${seats - usage.members === 1 ? "" : "s"} available.`
                  : "All seats are in use. Remove a member or ask a platform administrator to raise the seat allocation."}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader><CardTitle>Workspace</CardTitle><CardDescription>The organization name appears on reports and audit entries.</CardDescription></CardHeader>
        <CardContent>
          <form
            className="flex max-w-md flex-col items-end gap-2 sm:flex-row"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const nextName = cleanLine(name ?? org.name);
                if (!nextName) { toast.error("Organization name cannot be empty."); return; }
                await api("/orgs/current", { method: "PATCH", body: { name: nextName } });
                toast.success("Organization renamed");
                o.reload();
                reload();
              } catch (x) {
                toast.error((x as ApiError).message);
              }
            }}
          >
            <div className="w-full flex-1">
              <Field label="Organization name" htmlFor="org-name">
                <Input id="org-name" value={name ?? org.name} onChange={(e) => setName(e.target.value)} disabled={!manage} maxLength={120} />
              </Field>
            </div>
            {manage && <Button type="submit" className="w-full sm:w-auto" disabled={name === null || !cleanLine(name)}>Save</Button>}
          </form>
          {!manage && <p className="mt-2 text-xs text-muted-foreground">Only workspace owners and admins can rename the organization.</p>}
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Members</CardTitle>
            <CardDescription>{m.data ? `${m.data.members.length} member${m.data.members.length === 1 ? "" : "s"}${m.data.invitations.length ? ` · ${m.data.invitations.length} pending invitation${m.data.invitations.length === 1 ? "" : "s"}` : ""}` : "Loading membership…"}</CardDescription>
          </div>
          <Users className="h-4 w-4 text-muted-foreground" aria-hidden />
        </CardHeader>
        <CardContent className="space-y-4">
          {manage && (
            <form onSubmit={invite} className="flex flex-wrap items-end gap-2 rounded-xl border bg-background/35 p-3">
              <div className="min-w-56 flex-1">
                <Field label="Invite by email" htmlFor="invite-email"><Input id="invite-email" type="email" required value={inv.email} onChange={(e) => setInv({ ...inv, email: e.target.value })} placeholder="colleague@company.com" /></Field>
              </div>
              <Field label="Role" htmlFor="invite-role">
                <Select id="invite-role" value={inv.role} onChange={(e) => setInv({ ...inv, role: e.target.value })}>
                  <option value="admin">Admin</option>
                  <option value="member">Member</option>
                  <option value="viewer">Viewer (read-only)</option>
                </Select>
              </Field>
              <Button type="submit" loading={busy}><UserPlus className="h-4 w-4" />Invite</Button>
            </form>
          )}
          {!m.data ? <Skeleton className="h-24" /> : (
            <Table>
              <thead><tr className="border-b"><Th>Member</Th><Th>Role</Th><Th>Joined</Th><Th /></tr></thead>
              <tbody>
                {m.data.members.map((u: any) => (
                  <Tr key={u.user_id}>
                    <Td>
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-xs font-semibold text-primary" aria-hidden>
                          {(u.name ?? "?").slice(0, 1).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium">{u.name}</p>
                          <p className="truncate text-xs text-muted-foreground">{u.email ?? "email hidden"}</p>
                        </div>
                      </div>
                    </Td>
                    <Td>
                      {manage && u.role !== "owner" && u.user_id !== me!.user.id ? (
                        <Select
                          className="h-8 w-28 text-xs"
                          value={u.role}
                          onChange={async (e) => {
                            try {
                              await api(`/orgs/members/${u.user_id}`, { method: "PATCH", body: { role: e.target.value } });
                              toast.success("Role updated");
                              m.reload();
                            } catch (x) {
                              toast.error((x as ApiError).message);
                            }
                          }}
                          aria-label={`Role for ${u.name}`}
                        >
                          <option value="admin">admin</option>
                          <option value="member">member</option>
                          <option value="viewer">viewer</option>
                        </Select>
                      ) : <span className="capitalize">{u.role}</span>}
                    </Td>
                    <Td className="text-muted-foreground">{fmtDay(u.joined_at)}</Td>
                    <Td className="text-right">
                      {manage && u.role !== "owner" && (
                        <Button size="icon" variant="ghost" onClick={() => setRm(u)} aria-label={`Remove ${u.name}`}><Trash2 className="h-4 w-4 text-danger" /></Button>
                      )}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
          {m.data?.invitations.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Pending invitations</p>
              <ul className="divide-y text-sm">
                {m.data.invitations.map((i: any) => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="flex min-w-0 items-center gap-2"><Mail className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /><span className="truncate">{i.email}</span> <span className="text-xs text-muted-foreground">as {i.role}</span></span>
                    <Button size="sm" variant="ghost" onClick={async () => {
                      try {
                        await api(`/orgs/invitations/${i.id}`, { method: "DELETE" });
                        toast.success("Invitation revoked");
                        m.reload();
                      } catch (x) {
                        toast.error((x as ApiError).message);
                      }
                    }}>Revoke</Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!rm}
        onOpenChange={(x) => !x && setRm(null)}
        title="Remove member?"
        description={`${rm?.name} will lose access to this organization’s data and scans.`}
        destructive
        confirmLabel="Remove"
        onConfirm={async () => {
          try {
            await api(`/orgs/members/${rm.user_id}`, { method: "DELETE" });
            toast.success("Member removed");
            m.reload();
          } catch (x) {
            toast.error((x as ApiError).message);
          }
        }}
      />
    </>
  );
}
