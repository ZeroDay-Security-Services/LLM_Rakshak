"use client";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Bell, CheckCheck, Megaphone, Search, Send, Users } from "lucide-react";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Field, Input, Label, Select, Table, Td, Textarea, Th, Tr } from "@/components/ui/primitives";
import { NumericField } from "@/components/numeric-field";
import { ConfirmDialog, EmptyState, PageHeader, Pagination, TableSkeleton } from "@/components/shared";
import { api, ApiError } from "@/lib/api";
import { useApi, useDebounced } from "@/lib/hooks";
import { cleanLine, cleanText, cn, fmtDate, wholeNumber } from "@/lib/utils";

const ROLES = ["super_admin", "admin", "researcher", "user", "viewer"];
const LEVELS = [
  { value: "info", label: "Info" },
  { value: "success", label: "Success" },
  { value: "warning", label: "Warning" },
  { value: "critical", label: "Critical" },
];
const EMPTY = { title: "", body: "", link: "", level: "info", audience: "all", role: "user", expires_days: "30" as string | number };

const roleLabel = (r: string) => r.replace(/_/g, " ");
const levelVariant = (level: string): "danger" | "warning" | "success" | "primary" =>
  level === "critical" ? "danger" : level === "warning" ? "warning" : level === "success" ? "success" : "primary";
const tone = (level: string) => (level === "critical" ? "bg-danger" : level === "warning" ? "bg-warning" : level === "success" ? "bg-success" : "bg-primary");

function audienceLabel(b: any) {
  if (b.audience === "all") return "All active users";
  if (b.audience === "role") return `Active ${roleLabel(b.role ?? "user")} accounts`;
  return b.target_email ?? "Specific user";
}

export default function AdminNotifications() {
  const [f, setF] = useState({ ...EMPTY });
  const [q, setQ] = useState("");
  const dq = useDebounced(cleanLine(q), 250);
  const [selected, setSelected] = useState<any>(null);
  const [confirm, setConfirm] = useState(false);
  const [page, setPage] = useState(1);
  const history = useApi<any>("/admin/notifications", { page, size: 20 });
  const results = useApi<any>(f.audience === "user" && !selected && dq.trim().length >= 2 ? "/admin/users" : null, { q: dq, size: 8, active: true });

  const expiresDays = wholeNumber(f.expires_days, 1, 365);
  const canSend =
    cleanLine(f.title).length > 0 &&
    cleanText(f.body).length > 0 &&
    expiresDays !== null &&
    (f.audience !== "user" || !!selected) &&
    (f.audience !== "role" || !!f.role);

  const set = (patch: Partial<typeof f>) => setF((cur) => ({ ...cur, ...patch }));

  const audienceDescription =
    f.audience === "all"
      ? "every active user"
      : f.audience === "role"
        ? `every active ${roleLabel(f.role)} account`
        : selected
          ? `${selected.name} (${selected.email})`
          : "the selected user";

  const send = async () => {
    try {
      if (expiresDays === null) return;
      const body: any = {
        title: cleanLine(f.title),
        body: cleanText(f.body),
        link: cleanLine(f.link) || null,
        level: f.level,
        audience: f.audience,
        expires_days: expiresDays,
      };
      if (f.audience === "role") body.role = f.role;
      if (f.audience === "user") body.user_id = selected.id;
      const r = await api<any>("/admin/notifications", { method: "POST", body });
      toast.success(`Notification sent to ${r.recipients} ${r.recipients === 1 ? "user" : "users"}.`);
      setF({ ...EMPTY });
      setSelected(null);
      setQ("");
      setConfirm(false);
      setPage(1);
      history.reload();
    } catch (e) {
      toast.error((e as ApiError).message);
    }
  };

  return (
    <>
      <PageHeader
        title="User notifications"
        crumbs={[{ label: "Admin", href: "/admin" }, { label: "Notifications" }]}
        description="Send an in-app message to one account, a role or every active user. It appears in the notification bell and on the Notifications page."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/audit">
              <CheckCheck className="h-3.5 w-3.5" />
              Audit trail
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-primary" aria-hidden />
              Compose notification
            </CardTitle>
            <CardDescription>Recipients are resolved when you send. Suspended accounts are skipped.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field label="Title" htmlFor="notif-title" hint={`${f.title.length}/120 characters`}>
              <Input id="notif-title" value={f.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder="Scheduled maintenance tonight" autoComplete="off" />
            </Field>

            <Field label="Message" htmlFor="notif-body" hint={`${f.body.length}/1000 characters`}>
              <Textarea id="notif-body" rows={4} value={f.body} maxLength={1000} onChange={(e) => set({ body: e.target.value })} placeholder="Assessments will pause at 22:00 UTC for planned database maintenance." />
            </Field>

            <Field label="Link (optional)" htmlFor="notif-link" hint="Internal path only, for example /assessments or /settings.">
              <Input id="notif-link" value={f.link} maxLength={300} onChange={(e) => set({ link: e.target.value })} placeholder="/assessments" autoComplete="off" />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Audience" htmlFor="notif-audience">
                <Select id="notif-audience" value={f.audience} onChange={(e) => set({ audience: e.target.value })}>
                  <option value="all">All active users</option>
                  <option value="role">A platform role</option>
                  <option value="user">A specific user</option>
                </Select>
              </Field>
              <Field label="Severity" htmlFor="notif-level">
                <Select id="notif-level" value={f.level} onChange={(e) => set({ level: e.target.value })}>
                  {LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                </Select>
              </Field>
            </div>

            {f.audience === "role" && (
              <Field label="Role" htmlFor="notif-role">
                <Select id="notif-role" value={f.role} onChange={(e) => set({ role: e.target.value })}>
                  {ROLES.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
                </Select>
              </Field>
            )}

            {f.audience === "user" && (
              <div className="space-y-1.5">
                <Label htmlFor={selected ? undefined : "notif-user-search"}>Recipient</Label>
                {selected ? (
                  <div className="flex items-center justify-between gap-3 rounded-lg border bg-background p-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{selected.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{selected.email}</p>
                    </div>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setSelected(null)}>
                      Change
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                      <Input id="notif-user-search" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or email…" autoComplete="off" />
                    </div>
                    {dq.trim().length >= 2 && (
                      <div className="max-h-56 overflow-y-auto rounded-lg border bg-background">
                        {!results.data ? (
                          <p className="p-3 text-sm text-muted-foreground">Searching…</p>
                        ) : results.data.items.length === 0 ? (
                          <p className="p-3 text-sm text-muted-foreground">No accounts match that search.</p>
                        ) : (
                          <ul className="divide-y">
                            {results.data.items.map((u: any) => (
                              <li key={u.id}>
                                <button
                                  type="button"
                                  onClick={() => { setSelected(u); setQ(""); }}
                                  className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-accent"
                                >
                                  <span className="min-w-0">
                                    <span className="block truncate text-sm">{u.name}</span>
                                    <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
                                  </span>
                                  <span className="shrink-0 text-xs capitalize text-muted-foreground">{u.is_active ? roleLabel(u.role) : "suspended"}</span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <NumericField
              label="Expires after"
              id="notif-expiry"
              value={String(f.expires_days ?? "")}
              onChange={(v) => set({ expires_days: v })}
              min={1}
              max={365}
              unit="days"
              hint="Removed from user inboxes after this many days."
              required
            />

            <div className="flex flex-wrap items-center gap-2 border-t pt-4">
              <Button disabled={!canSend} onClick={() => setConfirm(true)}>
                <Send className="h-4 w-4" />
                Review and send
              </Button>
              <Button
                variant="ghost"
                onClick={() => { setF({ ...EMPTY }); setSelected(null); setQ(""); }}
                disabled={!f.title && !f.body && !f.link && !selected}
              >
                Clear
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-primary" aria-hidden />
                Live preview
              </CardTitle>
              <CardDescription>Exactly what appears in the bell menu.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-xl border bg-background p-3">
                <div className="flex items-start gap-3">
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", tone(f.level))} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{f.title.trim() || "Notification title"}</p>
                    <p className="mt-0.5 line-clamp-3 text-xs leading-relaxed text-muted-foreground">{f.body.trim() || "Your message appears here."}</p>
                    <p className="mt-1 text-xs text-muted-foreground">just now</p>
                  </div>
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                </div>
              </div>
              <dl className="mt-4 space-y-2 border-t pt-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Audience</dt>
                  <dd className="text-right font-medium">{audienceDescription}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Severity</dt>
                  <dd><Badge variant={levelVariant(f.level)} className="capitalize">{f.level}</Badge></dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Destination</dt>
                  <dd className="text-right font-medium">{f.link.trim() || "Notifications page"}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" aria-hidden />
                Delivery
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>Every recipient gets an unread badge in the notification bell and a row on their Notifications page.</p>
              <p>Messages are always delivered in-app, even if optional email notifications are off.</p>
              <p>The send action and recipient count are written to the audit log.</p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Recent sends</CardTitle>
          <CardDescription>Delivery and read counts for administrator notifications.</CardDescription>
        </CardHeader>
        {!history.data ? (
          <TableSkeleton />
        ) : history.data.items.length === 0 ? (
          <EmptyState icon={Megaphone} title="No notifications sent yet" description="Your first notification will appear here with delivery and read counts." />
        ) : (
          <>
            <Table>
              <thead>
                <tr className="border-b">
                  <Th>Notification</Th>
                  <Th>Audience</Th>
                  <Th className="text-right">Delivered</Th>
                  <Th className="text-right">Read</Th>
                  <Th>Sent</Th>
                </tr>
              </thead>
              <tbody>
                {history.data.items.map((b: any) => (
                  <Tr key={b.id}>
                    <Td className="max-w-md">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cn("h-2 w-2 shrink-0 rounded-full", tone(b.level))} aria-hidden />
                        <p className="font-medium">{b.title}</p>
                        <Badge variant={levelVariant(b.level)} className="capitalize">{b.level}</Badge>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{b.body}</p>
                    </Td>
                    <Td className="text-muted-foreground">{audienceLabel(b)}</Td>
                    <Td className="text-right tabular-nums">{b.recipients}</Td>
                    <Td className="text-right tabular-nums">{b.read_count}</Td>
                    <Td className="text-muted-foreground">
                      <p>{fmtDate(b.created_at)}</p>
                      <p className="text-xs">{b.created_by_email}</p>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <div className="px-4 pb-3">
              <Pagination page={page} size={20} total={history.data.total} onPage={setPage} />
            </div>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Send this notification?"
        description={`“${f.title.trim()}” will be delivered to ${audienceDescription}.`}
        confirmLabel="Send notification"
        onConfirm={send}
      />
    </>
  );
}
