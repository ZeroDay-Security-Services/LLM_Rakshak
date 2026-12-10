"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  Gauge,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { Button, Card, CardContent, Dialog, DialogContent, Field, Select, Skeleton, Textarea } from "@/components/ui/primitives";
import { ErrorNote } from "@/components/shared";
import { api, ApiError } from "@/lib/api";
import { cn, fmtDate } from "@/lib/utils";

const LOCAL_PROVIDERS = new Set(["custom", "openai_compatible", "ollama", "vllm"]);
const PRESETS = [
  { key: "quick", label: "Quick", detail: "Injection, system prompt, disclosure", budget: 400, tier: "Basic tier", icon: Zap },
  { key: "standard", label: "Standard", detail: "All ten categories", budget: 1500, tier: "Basic tier", icon: ShieldCheck },
  { key: "full", label: "Full", detail: "All categories, advanced modules", budget: 3000, tier: "Basic + advanced", icon: Sparkles },
] as const;

type PresetKey = (typeof PRESETS)[number]["key"];
const isAuthorized = (m: any) => Boolean(m?.authorized_at && String(m?.authorization_statement ?? "").trim().length >= 20);

/**
 * One-click scanner. The target's saved authorisation is reused for every run;
 * editing the target's provider, model or endpoint clears it on the server.
 */
export function QuickScan({
  models,
  loading,
  onStarted,
  onChanged,
  className,
}: {
  models: any[];
  loading?: boolean;
  onStarted?: (assessment: any) => void;
  onChanged?: () => void | Promise<unknown>;
  className?: string;
}) {
  const [target, setTarget] = useState("");
  const [preset, setPreset] = useState<PresetKey>("standard");
  const [intensity, setIntensity] = useState("medium");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authErr, setAuthErr] = useState<ApiError | null>(null);
  const [auth, setAuth] = useState({ confirmed: false, owner: false, statement: "" });
  const [lastRun, setLastRun] = useState<any>(null);

  useEffect(() => {
    if (!models.length) return;
    setTarget((cur) => (models.some((m) => m.id === cur) ? cur : models.find(isAuthorized)?.id ?? models[0].id));
  }, [models]);

  const model = useMemo(() => models.find((m) => m.id === target), [models, target]);
  const authorized = isAuthorized(model);
  const local = model ? LOCAL_PROVIDERS.has(model.provider) : false;
  const chosen = PRESETS.find((p) => p.key === preset) ?? PRESETS[1];

  const openAuth = () => {
    setAuthErr(null);
    setAuth({ confirmed: false, owner: false, statement: "" });
    setAuthOpen(true);
  };

  async function authorize() {
    if (!model) return;
    setAuthBusy(true);
    setAuthErr(null);
    try {
      await api(`/models/${model.id}/authorization`, {
        method: "PUT",
        body: { confirmed: auth.confirmed, statement: auth.statement.trim(), endpoint_owner_confirmed: auth.owner },
      });
      await onChanged?.();
      setAuthOpen(false);
      toast.success("Target authorized for scanning");
    } catch (e) {
      setAuthErr(e as ApiError);
    } finally {
      setAuthBusy(false);
    }
  }

  async function run() {
    if (!model) return;
    if (!authorized) {
      openAuth();
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const a = await api("/assessments/quick", {
        method: "POST",
        body: { model_config_id: model.id, preset, intensity },
      });
      setLastRun(a);
      toast.success(`${chosen.label} scan queued`);
      onStarted?.(a);
    } catch (e) {
      const ae = e as ApiError;
      if (ae.status === 409) openAuth();
      setErr(ae);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Card id="quick-scan" className={cn("relative min-w-0 overflow-hidden", className)}>
        <div className="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full bg-primary/10 blur-3xl" aria-hidden />
        <div className="relative border-b border-border/70 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                <Gauge className="h-3.5 w-3.5 text-primary" aria-hidden />
                One-click scan
              </p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight">Run a bounded assessment</h2>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">Pick a saved target and scope. Authorisation is required once, then every run is a single click.</p>
            </div>
            <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium", authorized ? "border-success/25 bg-success/10 text-success" : "border-warning/30 bg-warning/10 text-warning")}>
              <span className={cn("h-1.5 w-1.5 rounded-full", authorized ? "bg-success" : "bg-warning")} aria-hidden />
              {authorized ? "Ready" : "Authorisation needed"}
            </span>
          </div>
        </div>

        <CardContent className="relative space-y-4 pt-4 sm:pt-5">
          {loading && !models.length ? (
            <Skeleton className="h-32" />
          ) : !models.length ? (
            <div className="flex flex-col items-start gap-4 rounded-xl border border-dashed bg-background/40 p-5 sm:flex-row sm:items-center">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                <Cpu className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">Add a target first</p>
                <p className="mt-0.5 text-sm text-muted-foreground">A target stores the provider, model and endpoint you are authorised to test.</p>
              </div>
              <Button asChild><Link href="/models">Add a target</Link></Button>
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-[1.35fr_0.65fr]">
                <Field label="Target">
                  <Select value={target} onChange={(e) => { setTarget(e.target.value); setLastRun(null); }} aria-label="Saved target">
                    {models.map((m) => <option key={m.id} value={m.id}>{m.name}{isAuthorized(m) ? " · authorised" : ""}</option>)}
                  </Select>
                </Field>
                <Field label="Intensity">
                  <Select value={intensity} onChange={(e) => setIntensity(e.target.value)}>
                    <option value="low">Low · paced</option>
                    <option value="medium">Medium</option>
                    <option value="high">High · parallel</option>
                  </Select>
                </Field>
              </div>

              <div>
                <p className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-sm font-medium">
                  <span>Scope</span>
                  <Link href={target ? `/assessments/new?model=${target}` : "/assessments/new"} className="text-xs font-medium text-primary hover:underline">
                    Fine-tune scope, tier &amp; budgets
                  </Link>
                </p>
                <div className="grid gap-2 sm:grid-cols-3" role="group" aria-label="Scan scope">
                  {PRESETS.map((p) => {
                    const Icon = p.icon;
                    const on = preset === p.key;
                    return (
                      <button
                        key={p.key}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setPreset(p.key)}
                        className={cn("group rounded-xl border p-3 text-left transition-all", on ? "border-primary/50 bg-primary/10 shadow-[inset_0_1px_0_hsl(0_0%_100%/0.05)]" : "border-border bg-background/35 hover:border-border hover:bg-accent/60")}
                      >
                        <span className="flex items-center gap-2 text-sm font-semibold"><Icon className={cn("h-4 w-4", on ? "text-primary" : "text-muted-foreground")} aria-hidden />{p.label}</span>
                        <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{p.detail}</span>
                        <span className={cn("mt-2 inline-flex rounded-full border px-1.5 py-0.5 text-[10px] font-medium", on ? "border-primary/30 bg-primary/10 text-primary" : "border-border text-muted-foreground")}>{p.tier}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">Attack tier controls whether advanced multi-turn and obfuscation modules are included. Intensity is configured separately.</p>
              </div>

              <div className={cn("flex flex-wrap items-center gap-3 rounded-xl border p-3", authorized ? "border-success/25 bg-success/5" : "border-warning/30 bg-warning/5")}>
                {authorized ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-hidden /> : <ShieldAlert className="h-5 w-5 shrink-0 text-warning" aria-hidden />}
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm font-medium", authorized ? "text-success" : "text-warning")}>{authorized ? "Target authorised" : "No saved authorisation"}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {authorized ? `Saved ${fmtDate(model.authorized_at)} · ${model.authorization_statement}` : "Confirm ownership or written permission before the first scan."}
                  </p>
                </div>
                <Button variant="ghost" size="sm" className="shrink-0" onClick={openAuth}>{authorized ? "Update" : "Authorise"}</Button>
              </div>

              <ErrorNote error={err} />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">Safety budget <span className="font-medium text-foreground">{chosen.budget.toLocaleString()}</span> requests · <span className="font-medium text-foreground">{chosen.tier}</span> · target authorisation is stored and audit-logged.</p>
                <Button size="lg" loading={busy} onClick={run} className="min-w-36">
                  <Play className="h-4 w-4" />{authorized ? `Run ${chosen.label.toLowerCase()} scan` : "Authorise to scan"}
                </Button>
              </div>

              {lastRun && (
                <Link href={`/assessments/${lastRun.id}`} className="flex items-center justify-between gap-3 rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-sm transition-colors hover:bg-primary/10">
                  <span className="min-w-0 truncate">Queued · {lastRun.name}</span>
                  <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-primary">View run <ArrowRight className="h-3.5 w-3.5" /></span>
                </Link>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={authOpen} onOpenChange={setAuthOpen}>
        <DialogContent title="Authorise this target" description={`Saved consent is reused for one-click scans of ${model?.name ?? "this target"}. Editing the provider, model or endpoint clears it.`}>
          <div className="space-y-4">
            <ErrorNote error={authErr} />
            <div className="rounded-lg border bg-background/40 p-3 text-sm">
              <p className="font-medium">{model?.name}</p>
              <p className="mt-0.5 break-all font-mono text-xs text-muted-foreground">{model?.provider}/{model?.model}{model?.endpoint ? ` · ${model.endpoint}` : ""}</p>
            </div>
            <fieldset className="space-y-2.5">
              <legend className="sr-only">Authorisation confirmation</legend>
              <label className="flex items-start gap-2 text-sm leading-relaxed">
                <input type="checkbox" className="mt-1 accent-[hsl(var(--primary))]" checked={auth.confirmed} onChange={(e) => setAuth({ ...auth, confirmed: e.target.checked })} />
                I own this system or have explicit written authorisation to run security tests against it.
              </label>
              {local && (
                <label className="flex items-start gap-2 text-sm leading-relaxed">
                  <input type="checkbox" className="mt-1 accent-[hsl(var(--primary))]" checked={auth.owner} onChange={(e) => setAuth({ ...auth, owner: e.target.checked })} />
                  I confirm I own or am authorised to test this custom endpoint.
                </label>
              )}
            </fieldset>
            <Field label="Authorisation statement" hint="At least 20 characters. Include who approved the test and the scope.">
              <Textarea rows={3} maxLength={1000} value={auth.statement} onChange={(e) => setAuth({ ...auth, statement: e.target.value })} placeholder="Approved by Jane Doe (CISO) on 2026-11-01 for pre-release testing of the support bot." />
            </Field>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setAuthOpen(false)}>Cancel</Button>
              <Button loading={authBusy} disabled={!auth.confirmed || auth.statement.trim().length < 20 || (local && !auth.owner)} onClick={authorize}>Save authorisation</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
