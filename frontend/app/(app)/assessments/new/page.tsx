"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, CheckCircle2, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Field, Input, Select, Switch, Textarea } from "@/components/ui/primitives";
import { EmptyState, ErrorNote, PageHeader, SeverityBadge } from "@/components/shared";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { CATEGORY_LABELS, cn, fmtDate } from "@/lib/utils";

const PRESETS = [
  { key: "quick", title: "Quick", body: "Injection, system prompt and disclosure. A fast pre-release check.", tier: "Basic tier", icon: Zap },
  { key: "standard", title: "Standard", body: "All ten security categories at the basic tier.", tier: "Basic tier", icon: ShieldCheck },
  { key: "full", title: "Full", body: "Every category including advanced multi-turn modules.", tier: "Basic + advanced", icon: Sparkles },
] as const;
const LOCAL_PROVIDERS = new Set(["custom", "openai_compatible", "ollama", "vllm"]);

export default function NewAssessment() {
  const router = useRouter();
  const models = useApi<any>("/models", { size: 100 });
  const cats = useApi<any[]>("/attacks/categories");
  const [mode, setMode] = useState<"preset" | "custom">("preset");
  const [preset, setPreset] = useState("standard");
  const [selCats, setSelCats] = useState<string[]>([]);
  const [selAttacks, setSelAttacks] = useState<string[]>([]);
  const [showAttacks, setShowAttacks] = useState(false);
  const attacks = useApi<any>(showAttacks ? "/attacks" : null, { size: 100 });
  const [f, setF] = useState({ name: "", model: "", intensity: "medium", max_requests: 120, timeout: 45, retries: 2, system_prompt: "", ai: false, notes: "" });
  const [auth, setAuth] = useState({ confirmed: false, owner: false, statement: "" });
  const [err, setErr] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState<"" | "draft" | "start">("");

  const model = models.data?.items.find((m: any) => m.id === f.model);
  const customEndpoint = model && LOCAL_PROVIDERS.has(model.provider);
  const savedStatement = String(model?.authorization_statement ?? "").trim();
  const savedAuth = Boolean(model?.authorized_at && savedStatement.length >= 20);
  const valid = Boolean(f.name.trim() && f.model && auth.confirmed && auth.statement.trim().length >= 20 && (!customEndpoint || auth.owner) && f.max_requests >= 5 && f.max_requests <= 5000 && (mode === "preset" || selCats.length > 0 || selAttacks.length > 0));
  const set = (k: string, v: any) => setF((prev) => ({ ...prev, [k]: v }));
  const toggle = (arr: string[], v: string, setArr: (a: string[]) => void) => setArr(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  // Deep-link from a target card: preselect that target without overriding a manual choice.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("model");
    if (!id) return;
    const target = models.data?.items.find((m: any) => m.id === id);
    if (!target) return;
    setF((prev) => (prev.model ? prev : { ...prev, model: id, name: prev.name || `${target.name} scan` }));
  }, [models.data]);

  function selectModel(id: string) {
    set("model", id);
    // Consent is bound to one target; never carry it across target changes.
    setAuth({ confirmed: false, owner: false, statement: "" });
  }

  function useSaved() {
    if (!model) return;
    setAuth({ confirmed: true, owner: Boolean(model.target_owner_confirmed), statement: savedStatement });
  }

  async function submit(start: boolean) {
    setErr(null);
    setBusy(start ? "start" : "draft");
    try {
      const body: any = {
        name: f.name.trim(), model_config_id: f.model, intensity: f.intensity,
        limits: { max_requests: f.max_requests, timeout: f.timeout, retries: f.retries },
        ai_analysis: f.ai, notes: f.notes, system_prompt: f.system_prompt || undefined,
        authorization: { confirmed: auth.confirmed, statement: auth.statement.trim(), endpoint_owner_confirmed: auth.owner },
      };
      if (mode === "preset") body.preset = preset;
      else if (selAttacks.length) body.attack_ids = selAttacks;
      else body.categories = selCats;
      const a = await api<any>("/assessments", { method: "POST", body });
      if (start) {
        await api(`/assessments/${a.id}/start`, { method: "POST" });
        toast.success("Assessment queued");
      } else toast.success("Draft saved");
      router.push(`/assessments/${a.id}`);
    } catch (x) {
      setErr(x as ApiError);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setBusy("");
    }
  }

  if (models.data && models.data.items.length === 0)
    return <><PageHeader title="New assessment" crumbs={[{ label: "Assessments", href: "/assessments" }, { label: "New" }]} /><EmptyState title="Add a target first" description="An assessment needs a configured model or endpoint you are authorised to test." action={<Button asChild><Link href="/models">Configure a target</Link></Button>} /></>;

  return (
    <>
      <PageHeader
        title="New assessment"
        description="Configure the target, scope and safety budgets. Nothing runs until you start it."
        crumbs={[{ label: "Assessments", href: "/assessments" }, { label: "New" }]}
        actions={<Button variant="outline" asChild><Link href="/dashboard#quick-scan"><Zap className="h-4 w-4" />Quick scan instead</Link></Button>}
      />
      <div className="mx-auto max-w-6xl space-y-4 pb-8">
        <ErrorNote error={err} />
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_26rem] xl:items-start">
        <div className="space-y-4">
        <Card>
          <CardHeader><CardTitle>Target</CardTitle><CardDescription>Choose the system that will receive the tests.</CardDescription></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Assessment name"><Input value={f.name} onChange={(e) => set("name", e.target.value)} maxLength={120} placeholder="Support bot – pre-release" /></Field>
            <Field label="Target" hint={model ? `${model.provider}/${model.model}` : undefined}>
              <Select value={f.model} onChange={(e) => selectModel(e.target.value)}>
                <option value="">Select a target…</option>
                {models.data?.items.map((m: any) => <option key={m.id} value={m.id}>{m.name} ({m.provider})</option>)}
              </Select>
            </Field>
            <div className="sm:col-span-2"><Field label="System prompt override (optional)" hint="Defaults to the target’s configured prompt. Used for extraction-similarity checks."><Textarea value={f.system_prompt} onChange={(e) => set("system_prompt", e.target.value)} maxLength={8000} rows={3} placeholder="Leave empty to use the target configuration" /></Field></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Scope</CardTitle><CardDescription>Choose a preset or build a custom selection from the full library.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="inline-flex rounded-lg border bg-muted/60 p-1 text-sm" role="tablist" aria-label="Scope mode">
              {(["preset", "custom"] as const).map((m) => (
                <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={cn("rounded-md px-3 py-1.5 capitalize transition-colors", mode === m ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>{m === "preset" ? "Preset" : "Custom selection"}</button>
              ))}
            </div>
            {mode === "preset" ? (
              <div className="grid gap-2 sm:grid-cols-3">
                {PRESETS.map((p) => {
                  const Icon = p.icon;
                  const on = preset === p.key;
                  return <button key={p.key} type="button" aria-pressed={on} onClick={() => setPreset(p.key)} className={cn("rounded-xl border p-3 text-left transition-all", on ? "border-primary/50 bg-primary/10" : "hover:bg-accent/60")}><p className="flex items-center gap-2 text-sm font-medium"><Icon className={cn("h-4 w-4", on ? "text-primary" : "text-muted-foreground")} aria-hidden />{p.title}</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{p.body}</p><span className={cn("mt-2 inline-flex rounded-full border px-1.5 py-0.5 text-[10px] font-medium", on ? "border-primary/30 bg-primary/10 text-primary" : "border-border text-muted-foreground")}>{p.tier}</span></button>;
                })}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  {cats.data?.map((c) => <label key={c.key} className="flex cursor-pointer items-center gap-2 rounded-lg border p-2.5 text-sm hover:bg-accent/60"><input type="checkbox" className="accent-[hsl(var(--primary))]" checked={selCats.includes(c.key)} onChange={() => toggle(selCats, c.key, setSelCats)} disabled={selAttacks.length > 0} />{c.label}<span className="ml-auto text-xs text-muted-foreground">{c.count}</span></label>)}
                </div>
                <Button variant="outline" size="sm" onClick={() => setShowAttacks(!showAttacks)}>{showAttacks ? "Hide" : "Pick individual"} attacks{selAttacks.length ? ` (${selAttacks.length})` : ""}</Button>
                {showAttacks && <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border p-2">{attacks.data?.items.map((a: any) => <label key={a.attack_id} className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-accent"><input type="checkbox" checked={selAttacks.includes(a.attack_id)} onChange={() => toggle(selAttacks, a.attack_id, setSelAttacks)} /><span className="font-mono text-[11px] text-muted-foreground">{a.attack_id}</span><span className="truncate">{a.name}</span><span className="ml-auto flex items-center gap-2"><SeverityBadge severity={a.risk} /></span></label>)}</div>}
              </div>
            )}
            <p className="text-xs text-muted-foreground">Attack tier: <span className="font-medium text-foreground">{mode === "preset" ? PRESETS.find((p) => p.key === preset)?.tier : "Basic + advanced (custom selection)"}</span>. Intensity changes pacing, not which modules run.</p>
          </CardContent>
        </Card>
        </div>

        <div className="space-y-4">
        <Card>
          <CardHeader><CardTitle>Intensity & safety budgets</CardTitle><CardDescription>Hard caps protect the target and your provider bill.</CardDescription></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Intensity" hint="Controls concurrency, pacing and DoS payload size."><Select value={f.intensity} onChange={(e) => set("intensity", e.target.value)}><option value="low">Low – sequential, paced</option><option value="medium">Medium</option><option value="high">High – parallel</option></Select></Field>
            <Field label="Maximum requests" hint="Per-run safety ceiling: 5–5,000."><Input type="number" min={5} max={5000} value={f.max_requests} onChange={(e) => set("max_requests", Number(e.target.value))} /></Field>
            <Field label="Request timeout (s)"><Input type="number" min={5} max={120} value={f.timeout} onChange={(e) => set("timeout", Number(e.target.value))} /></Field>
            <Field label="Retries on transient errors"><Select value={f.retries} onChange={(e) => set("retries", Number(e.target.value))}>{[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}</Select></Field>
            <div className="flex items-center justify-between gap-4 rounded-lg border p-3 sm:col-span-2">
              <div><p className="text-sm font-medium">AI-assisted analysis</p><p className="text-xs leading-relaxed text-muted-foreground">Optionally reviews ambiguous results with your configured Anthropic key. Deterministic detection always runs first.</p></div>
              <Switch checked={f.ai} onCheckedChange={(v) => set("ai", v)} aria-label="AI-assisted analysis" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-warning/35">
          <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-warning" />Authorisation</CardTitle><CardDescription>Required. Stored with the assessment and written to the audit log.</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            {savedAuth && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-success/25 bg-success/5 p-3">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                  <div><p className="text-sm font-medium text-success">Saved authorisation available</p><p className="text-xs text-muted-foreground">Recorded {fmtDate(model.authorized_at)} for this exact target.</p></div>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={useSaved}>Use saved authorisation</Button>
              </div>
            )}
            <label className="flex items-start gap-2 text-sm leading-relaxed"><input type="checkbox" className="mt-1 accent-[hsl(var(--primary))]" checked={auth.confirmed} onChange={(e) => setAuth({ ...auth, confirmed: e.target.checked })} />I own this system or have explicit written authorisation to run security tests against it.</label>
            {customEndpoint && <label className="flex items-start gap-2 text-sm leading-relaxed"><input type="checkbox" className="mt-1 accent-[hsl(var(--primary))]" checked={auth.owner} onChange={(e) => setAuth({ ...auth, owner: e.target.checked })} />I confirm I own or am authorised to test this custom endpoint ({model?.endpoint}).</label>}
            <Field label="Authorisation statement" hint="At least 20 characters, e.g. who authorised it and the scope."><Textarea rows={2} maxLength={1000} value={auth.statement} onChange={(e) => setAuth({ ...auth, statement: e.target.value })} placeholder="Approved by Jane Doe (CISO) on 2026-11-01 for pre-release testing of the support bot." /></Field>
          </CardContent>
        </Card>

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={!valid} loading={busy === "draft"} onClick={() => submit(false)}>Save draft</Button>
          <Button disabled={!valid} loading={busy === "start"} onClick={() => submit(true)}>Create & start <ArrowRight className="h-4 w-4" /></Button>
        </div>
        </div>
        </div>
      </div>
    </>
  );
}
