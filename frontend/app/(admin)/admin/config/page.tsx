"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Select, Skeleton, Switch, Textarea } from "@/components/ui/primitives";
import { NumericField } from "@/components/numeric-field";
import { PageHeader } from "@/components/shared";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { cleanText, wholeNumber } from "@/lib/utils";

const PROVIDERS = [["anthropic", "Anthropic Claude"], ["openai", "OpenAI"], ["gemini", "Google Gemini"], ["huggingface", "Hugging Face"], ["groq", "Groq"], ["openai_compatible", "OpenAI-compatible"], ["custom", "Custom self-hosted"]];
const FEATURES = [["ai_analysis", "AI-assisted analysis"], ["organizations", "Organizations & invitations"]];
function ConcurrencyLimit({ value, edit, onSave }: { value: number; edit: boolean; onSave: (v: number) => void }) {
  const [raw, setRaw] = useState(String(value ?? 1));
  const n = wholeNumber(raw, 1, 500);
  return (
    <form className="flex flex-wrap items-start gap-2" onSubmit={(e) => { e.preventDefault(); if (n === null) return; onSave(n); }}>
      <div className="min-w-[14rem] flex-1">
        <NumericField label="Maximum concurrent assessment jobs" value={raw} onChange={setRaw} min={1} max={500} required disabled={!edit} />
      </div>
      {edit && <Button type="submit" className="mt-[29px]" disabled={n === null}>Save</Button>}
    </form>
  );
}

export default function Config() {
  const { can } = useAuth(); const d = useApi<any>("/admin/settings"); const [ann, setAnn] = useState({ text: "", level: "info" }); const edit = can("admin:config");
  if (!d.data) return <Skeleton className="h-96" />;
  const c = d.data;
  const save = async (patch: any, msg = "Saved") => { try { const r = await api("/admin/settings", { method: "PUT", body: patch }); d.setData(r); toast.success(msg); } catch (e) { toast.error((e as ApiError).message); } };
  const toggleProvider = (k: string) => save({ enabled_providers: c.enabled_providers.includes(k) ? c.enabled_providers.filter((x: string) => x !== k) : [...c.enabled_providers, k] });
  return <><PageHeader title="Platform configuration" crumbs={[{ label: "Admin", href: "/admin" }, { label: "Configuration" }]} description={edit ? "Changes apply immediately and are audit-logged." : "Read-only: super admin required to change settings."} />
    <div className="grid gap-4 xl:grid-cols-2 xl:items-start">
      <div className="space-y-4">
      <Card><CardHeader><CardTitle>Access</CardTitle></CardHeader><CardContent className="space-y-4">
        <div className="flex items-center justify-between"><div><p className="text-sm font-medium">Open registration</p><p className="text-xs text-muted-foreground">Allow new accounts to sign up.</p></div><Switch checked={c.registration_open} disabled={!edit} onCheckedChange={(v) => save({ registration_open: v })} aria-label="Open registration" /></div>
        <div className="flex items-center justify-between"><div><p className="text-sm font-medium text-warning">Maintenance mode</p><p className="text-xs text-muted-foreground">Blocks the user API (503). Admin and sign-in remain available.</p></div><Switch checked={c.maintenance_mode} disabled={!edit} onCheckedChange={(v) => save({ maintenance_mode: v }, v ? "Maintenance mode ON" : "Maintenance mode OFF")} aria-label="Maintenance mode" /></div></CardContent></Card>
      <Card><CardHeader><CardTitle>Limits</CardTitle></CardHeader><CardContent><ConcurrencyLimit value={c.max_concurrent_jobs} edit={edit} onSave={(v) => save({ max_concurrent_jobs: v })} /><p className="mt-2 text-xs text-muted-foreground">Member-seat limits are set per workspace. Per-run scan budgets and platform concurrency limits are enforced by the scanner.</p></CardContent></Card>
      <Card><CardHeader><CardTitle>Supported AI providers</CardTitle></CardHeader><CardContent className="space-y-3">{PROVIDERS.map(([k, l]) => <div key={k} className="flex items-center justify-between"><span className="text-sm">{l}</span><Switch checked={c.enabled_providers.includes(k)} disabled={!edit} onCheckedChange={() => toggleProvider(k)} aria-label={l} /></div>)}</CardContent></Card>
      </div>
      <div className="space-y-4">
      <Card><CardHeader><CardTitle>Feature availability</CardTitle></CardHeader><CardContent className="space-y-3">{FEATURES.map(([k, l]) => <div key={k} className="flex items-center justify-between"><span className="text-sm">{l}</span><Switch checked={c.features[k]} disabled={!edit} onCheckedChange={(v) => save({ features: { [k]: v } })} aria-label={l} /></div>)}</CardContent></Card>
      <Card><CardHeader><CardTitle>System announcement</CardTitle><CardDescription>Sent as an in-app notification to every active user.</CardDescription></CardHeader><CardContent className="space-y-3">{c.announcement?.active && <p className="rounded-md border p-2 text-xs">Current: [{c.announcement.level}] {c.announcement.text}</p>}
        <Textarea rows={2} maxLength={500} value={ann.text} onChange={(e) => setAnn({ ...ann, text: e.target.value })} disabled={!edit} placeholder="Scheduled maintenance tonight at 22:00 UTC…" aria-label="Announcement text" />
        <div className="flex gap-2"><Select className="w-36" value={ann.level} onChange={(e) => setAnn({ ...ann, level: e.target.value })} disabled={!edit}><option value="info">Info</option><option value="warning">Warning</option><option value="critical">Critical</option></Select>
          <Button disabled={!edit || !ann.text.trim()} onClick={async () => { try { await api("/admin/announcements", { method: "POST", body: { ...ann, text: cleanText(ann.text), active: true } }); toast.success("Announcement published"); setAnn({ text: "", level: "info" }); d.reload(); } catch (e) { toast.error((e as ApiError).message); } }}>Publish</Button>
          {c.announcement?.active && <Button variant="outline" disabled={!edit} onClick={async () => { await api("/admin/announcements", { method: "POST", body: { text: c.announcement.text, level: c.announcement.level, active: false } }); toast.success("Announcement cleared"); d.reload(); }}>Clear</Button>}</div></CardContent></Card></div></div></>;
}
