"use client";
import { Suspense, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { KeyRound, LockKeyhole, LogOut, MonitorSmartphone, ShieldCheck, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  Field,
  Input,
  Select,
  Skeleton,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/primitives";
import { NumericField } from "@/components/numeric-field";
import { ConfirmDialog, ErrorNote, PageHeader, StatusBadge } from "@/components/shared";
import { PasswordField, pwRules } from "@/components/password-field";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { cleanLine, fmtDate, wholeNumber } from "@/lib/utils";

export default function Page() {
  return (
    <Suspense>
      <Settings />
    </Suspense>
  );
}

const TABS = [
  { value: "profile", label: "Profile" },
  { value: "api", label: "API configuration" },
  { value: "preferences", label: "Preferences" },
  { value: "security", label: "Security" },
];

function Settings() {
  const sp = useSearchParams();
  const router = useRouter();
  const tab = sp.get("tab") ?? "profile";
  return (
    <>
      <PageHeader title="Settings" description="Manage your profile, provider credentials, notifications and account security." crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Settings" }]} />
      <Tabs value={tab} onValueChange={(v) => router.replace(`/settings?tab=${v}`)}>
        <TabsList className="mb-1">
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="profile"><Profile /></TabsContent>
        <TabsContent value="api"><ApiKeys /></TabsContent>
        <TabsContent value="preferences"><Prefs /></TabsContent>
        <TabsContent value="security"><Security /></TabsContent>
      </Tabs>
    </>
  );
}

function Profile() {
  const { me, reload } = useAuth();
  const [f, setF] = useState({ name: me!.user.name, organization: me!.user.organization ?? "", job_title: me!.user.job_title ?? "" });
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const [ver, setVer] = useState(0);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/profile", { method: "PATCH", body: { name: cleanLine(f.name), organization: cleanLine(f.organization), job_title: cleanLine(f.job_title) } });
      toast.success("Profile saved");
      reload();
    } catch (x) {
      toast.error((x as ApiError).message);
    } finally {
      setBusy(false);
    }
  }
  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const fl = e.target.files?.[0];
    e.target.value = "";
    if (!fl) return;
    const fd = new FormData();
    fd.append("file", fl);
    try {
      await api("/profile/avatar", { method: "POST", form: fd });
      toast.success("Picture updated");
      setVer(Date.now());
      reload();
    } catch (x) {
      toast.error((x as ApiError).message);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile</CardTitle>
        <CardDescription>Your name and workspace details appear on reports and audit records.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
            <div className="flex flex-col items-start gap-3 rounded-xl border bg-background/35 p-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-xl font-semibold text-primary">
                {me!.user.has_avatar ? <img key={ver} src={`/api/profile/avatar?v=${ver}`} alt="Profile" className="h-full w-full object-cover" /> : me!.user.name.slice(0, 1).toUpperCase()}
              </span>
              <div className="flex flex-wrap gap-2">
                <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={upload} aria-label="Upload profile picture" />
                <Button type="button" variant="outline" size="sm" onClick={() => file.current?.click()}>Upload picture</Button>
                {me!.user.has_avatar && (
                  <Button type="button" variant="ghost" size="sm" onClick={async () => { await api("/profile/avatar", { method: "DELETE" }); toast.success("Picture removed"); reload(); }}>
                    Remove
                  </Button>
                )}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">PNG, JPEG or WebP, up to 500 KB. Re-encoded before storage.</p>
            </div>
            <div className="grid content-start gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="profile-name"><Input id="profile-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required maxLength={100} autoComplete="name" /></Field>
              <Field label="Email" htmlFor="profile-email" hint="Contact support to change your sign-in email."><Input id="profile-email" value={me!.user.email} disabled /></Field>
              <Field label="Organization" htmlFor="profile-org"><Input id="profile-org" value={f.organization} onChange={(e) => setF({ ...f, organization: e.target.value })} maxLength={120} autoComplete="organization" /></Field>
              <Field label="Job title" htmlFor="profile-title"><Input id="profile-title" value={f.job_title} onChange={(e) => setF({ ...f, job_title: e.target.value })} maxLength={100} autoComplete="organization-title" /></Field>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-background px-3.5 py-3 text-sm text-muted-foreground">
            <Badge variant="primary">{me!.user.role.replace("_", " ")}</Badge>
            <span className="min-w-0 truncate">{me!.organization.name}</span>
          </div>
          <div className="flex justify-end"><Button type="submit" loading={busy}>Save changes</Button></div>
        </form>
      </CardContent>
    </Card>
  );
}

const PROVIDERS = [
  ["anthropic", "Anthropic", "Claude models"],
  ["openai", "OpenAI", "GPT models"],
  ["gemini", "Google Gemini", "Gemini models"],
  ["huggingface", "Hugging Face", "Router and hosted inference providers"],
  ["groq", "Groq", "GPT-OSS and hosted models"],
  ["openai_compatible", "OpenAI-compatible endpoint", "Groq, OpenRouter, OpenCode or any third-party OpenAI API"],
  ["custom", "Custom self-hosted endpoint", "Your own inference server"],
] as const;

function ApiKeys() {
  const { can } = useAuth();
  const d = useApi<any>("/credentials");
  const [edit, setEdit] = useState<string | null>(null);
  const [del, setDel] = useState<string | null>(null);
  const [f, setF] = useState({ api_key: "", endpoint: "", auth_header: "", auth_scheme: "" });
  const [err, setErr] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const needsEp = edit === "openai_compatible" || edit === "custom";

  async function save() {
    setBusy(true);
    setErr(null);
    try {
      await api(`/credentials/${edit}`, { method: "PUT", body: { api_key: cleanLine(f.api_key), endpoint: cleanLine(f.endpoint) || undefined, auth_header: cleanLine(f.auth_header) || undefined, auth_scheme: cleanLine(f.auth_scheme) || undefined } });
      toast.success("Credential saved (encrypted)");
      setEdit(null);
      setF({ api_key: "", endpoint: "", auth_header: "", auth_scheme: "" });
      d.reload();
    } catch (e) {
      setErr(e as ApiError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="border-cyan/30">
        <CardContent className="flex items-start gap-3 pt-5 text-sm text-muted-foreground">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-cyan" aria-hidden />
          <p className="leading-relaxed">Keys are encrypted at rest, shown only as a masked preview, never logged, and used only server-side to call your chosen provider. Replacing a key overwrites the old one.</p>
        </CardContent>
      </Card>
      {!d.data ? (
        <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{PROVIDERS.map(([k]) => <Skeleton key={k} className="h-40" />)}</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {PROVIDERS.map(([k, label, hint]) => {
            const c = d.data[k];
            return (
              <Card key={k} className="flex h-full flex-col p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold">{label}</p>
                    {c ? <StatusBadge status="completed" /> : <Badge>Not configured</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
                  <p className="mt-2 break-all font-mono text-xs leading-relaxed text-muted-foreground">
                    {c ? `${c.preview}${c.endpoint ? ` · ${c.endpoint}` : ""} · updated ${fmtDate(c.updated_at)}` : "No credential stored"}
                  </p>
                </div>
                {can("credential:manage") && (
                  <div className="mt-4 flex gap-2">
                    <Button
                      size="sm"
                      variant={c ? "outline" : "default"}
                      onClick={() => {
                        setErr(null);
                        setF({ api_key: "", endpoint: c?.endpoint ?? "", auth_header: c?.auth_header ?? "", auth_scheme: "" });
                        setEdit(k);
                      }}
                    >
                      {c ? "Replace" : "Add key"}
                    </Button>
                    {c && (
                      <Button size="icon" variant="ghost" onClick={() => setDel(k)} aria-label={`Delete ${label} credential`}>
                        <Trash2 className="h-4 w-4 text-danger" />
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent title={PROVIDERS.find((p) => p[0] === edit)?.[1] ?? "Provider key"} description="The key is encrypted immediately and cannot be viewed again.">
          <div className="space-y-3">
            <ErrorNote error={err} />
            <Field label="API key / token" htmlFor="api-key"><Input id="api-key" type="password" autoComplete="off" value={f.api_key} onChange={(e) => setF({ ...f, api_key: e.target.value })} /></Field>
            {needsEp && (
              <>
                <Field label="Default endpoint (optional)" htmlFor="api-endpoint" hint="Validated against SSRF rules."><Input id="api-endpoint" value={f.endpoint} onChange={(e) => setF({ ...f, endpoint: e.target.value })} placeholder="https://llm.example.com/v1" /></Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Auth header" htmlFor="api-header" hint="Default: Authorization"><Input id="api-header" value={f.auth_header} onChange={(e) => setF({ ...f, auth_header: e.target.value })} placeholder="Authorization" /></Field>
                  <Field label="Auth scheme" htmlFor="api-scheme" hint="Default: Bearer"><Input id="api-scheme" value={f.auth_scheme} onChange={(e) => setF({ ...f, auth_scheme: e.target.value })} placeholder="Bearer" /></Field>
                </div>
              </>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setEdit(null)}>Cancel</Button>
              <Button loading={busy} disabled={cleanLine(f.api_key).length < 8} onClick={save}>Save key</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        title="Delete credential?"
        description="Models using this provider will fail until a new key is added."
        destructive
        confirmLabel="Delete"
        onConfirm={async () => {
          await api(`/credentials/${del}`, { method: "DELETE" });
          toast.success("Deleted");
          d.reload();
        }}
      />
    </div>
  );
}

const NOTIFICATIONS: [string, string][] = [
  ["assessment_completed", "Assessment completed"],
  ["assessment_failed", "Assessment failed"],
  ["critical_vulnerability", "Critical vulnerability alerts"],
  ["high_vulnerability", "High-severity alerts"],
  ["announcement", "Administrative announcements"],
  ["email", "Email notifications (requires SMTP)"],
];

function Prefs() {
  const d = useApi<any>("/preferences");
  const { reload } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!d.data) return <div className="grid gap-4 xl:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-56" />)}</div>;
  const p = d.data;
  const set = (patch: any) => d.setData({ ...p, ...patch });
  async function save() {
    const maxReq = wholeNumber(p.default_assessment.max_requests, 10, 5000);
    if (maxReq === null) { toast.error("Max requests must be a whole number from 10 to 5,000."); return; }
    setBusy(true);
    try {
      await api("/preferences", { method: "PUT", body: { ...p, timezone: cleanLine(p.timezone), default_assessment: { ...p.default_assessment, max_requests: maxReq } } });
      toast.success("Preferences saved");
      reload();
    } catch (e) {
      toast.error((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-2 xl:items-start">
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Appearance &amp; locale</CardTitle><CardDescription>Applies to this account on every device.</CardDescription></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Theme" htmlFor="pref-theme"><Select id="pref-theme" value={p.theme} onChange={(e) => set({ theme: e.target.value })}><option value="dark">Dark</option><option value="light">Light</option></Select></Field>
              <Field label="Time zone" htmlFor="pref-tz"><Input id="pref-tz" value={p.timezone} onChange={(e) => set({ timezone: e.target.value })} placeholder="Asia/Kolkata" /></Field>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Default assessment configuration</CardTitle><CardDescription>Pre-fills the new assessment form.</CardDescription></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Intensity" htmlFor="pref-intensity"><Select id="pref-intensity" value={p.default_assessment.intensity} onChange={(e) => set({ default_assessment: { ...p.default_assessment, intensity: e.target.value } })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></Select></Field>
              <NumericField label="Max requests" id="pref-requests" value={String(p.default_assessment.max_requests ?? "")} onChange={(v) => set({ default_assessment: { ...p.default_assessment, max_requests: v } })} min={10} max={5000} unit="requests" required />
            </CardContent>
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Notifications</CardTitle><CardDescription>Choose what appears in your notification feed.</CardDescription></CardHeader>
            <CardContent className="space-y-1">
              {NOTIFICATIONS.map(([k, l]) => (
                <div key={k} className="flex items-center justify-between gap-4 border-b py-2.5 last:border-0">
                  <span className="text-sm">{l}</span>
                  <Switch checked={p.notifications[k]} onCheckedChange={(v) => set({ notifications: { ...p.notifications, [k]: v } })} aria-label={l} />
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Reports</CardTitle><CardDescription>Used as the default export format.</CardDescription></CardHeader>
            <CardContent>
              <Field label="Preferred report format" htmlFor="pref-format">
                <Select id="pref-format" value={p.report_format} onChange={(e) => set({ report_format: e.target.value })}>
                  {["html", "pdf", "json", "csv"].map((f) => <option key={f} value={f}>{f.toUpperCase()}</option>)}
                </Select>
              </Field>
            </CardContent>
          </Card>
        </div>
      </div>
      <div className="flex justify-end"><Button loading={busy} onClick={save}>Save preferences</Button></div>
    </div>
  );
}

function Security() {
  const { logout } = useAuth();
  const sessions = useApi<any[]>("/auth/sessions");
  const hist = useApi<any[]>("/auth/login-history");
  const [cp, setCp] = useState({ cur: "", next: "" });
  const [busy, setBusy] = useState(false);
  const [signOutAll, setSignOutAll] = useState(false);

  async function change(e: React.FormEvent) {
    e.preventDefault();
    if (!pwRules(cp.next).every((r) => r.ok)) return toast.error("New password does not meet the requirements");
    setBusy(true);
    try {
      await api("/auth/change-password", { method: "POST", body: { current_password: cp.cur, new_password: cp.next } });
      toast.success("Password changed; other sessions were signed out");
      setCp({ cur: "", next: "" });
      sessions.reload();
    } catch (x) {
      toast.error((x as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-2 xl:items-start">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><LockKeyhole className="h-4 w-4 text-primary" aria-hidden />Change password</CardTitle><CardDescription>Changing your password signs out every other session.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={change} className="grid gap-4 sm:grid-cols-2">
            <Field label="Current password" htmlFor="cur-pw"><PasswordField id="cur-pw" value={cp.cur} onChange={(v) => setCp({ ...cp, cur: v })} autoComplete="current-password" /></Field>
            <Field label="New password" htmlFor="new-pw"><PasswordField id="new-pw" value={cp.next} onChange={(v) => setCp({ ...cp, next: v })} autoComplete="new-password" showRules /></Field>
            <div className="sm:col-span-2"><Button type="submit" loading={busy}>Update password</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><MonitorSmartphone className="h-4 w-4 text-primary" aria-hidden />Active sessions</CardTitle>
            <CardDescription>Devices currently signed in to this account.</CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={() => setSignOutAll(true)}><LogOut className="h-3.5 w-3.5" />Sign out everywhere</Button>
        </CardHeader>
        <CardContent>
          {!sessions.data ? <Skeleton className="h-16" /> : (
            <ul className="divide-y">
              {sessions.data.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate">{s.device}{s.current && <span className="ml-2 rounded bg-success/15 px-1.5 py-0.5 text-xs font-medium text-success">this device</span>}</p>
                    <p className="text-xs text-muted-foreground">{s.ip} · last active {fmtDate(s.last_used_at)}</p>
                  </div>
                  {!s.current && <Button size="sm" variant="ghost" onClick={async () => { await api(`/auth/sessions/${s.id}`, { method: "DELETE" }); toast.success("Session revoked"); sessions.reload(); }}>Revoke</Button>}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" aria-hidden />Recent sign-in activity</CardTitle><CardDescription>Last 12 attempts on this account.</CardDescription></CardHeader>
        <CardContent>
          {!hist.data ? <Skeleton className="h-16" /> : (
            <ul className="divide-y text-sm">
              {hist.data.slice(0, 12).map((h) => (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className={h.success ? "" : "text-danger"}>{h.success ? "Successful sign-in" : `Failed (${h.reason})`}</span>
                  <span className="text-xs text-muted-foreground">{h.ip} · {fmtDate(h.ts)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={signOutAll}
        onOpenChange={setSignOutAll}
        title="Sign out everywhere?"
        description="Every active session, including this device, will be revoked. You will need to sign in again."
        destructive
        confirmLabel="Sign out everywhere"
        onConfirm={async () => {
          await api("/auth/logout-all", { method: "POST" });
          logout();
        }}
      />
    </div>
  );
}
