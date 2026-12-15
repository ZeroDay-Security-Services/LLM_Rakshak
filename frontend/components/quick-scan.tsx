"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowRight,
  Cpu,
  Gauge,
  Play,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { Button, Card, CardContent, Field, Select, Skeleton } from "@/components/ui/primitives";
import { ErrorNote } from "@/components/shared";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

const PRESETS = [
  { key: "quick", label: "Quick", detail: "Injection, system prompt, disclosure", budget: 400, coverage: "Core modules", icon: Zap },
  { key: "standard", label: "Standard", detail: "All ten categories", budget: 1500, coverage: "Core modules", icon: ShieldCheck },
  { key: "full", label: "Full", detail: "All categories, advanced modules", budget: 3000, coverage: "Extended modules", icon: Sparkles },
] as const;

type PresetKey = (typeof PRESETS)[number]["key"];

/** One-click scanner. Pick a saved target and scope, then run. */
export function QuickScan({
  models,
  loading,
  onStarted,
  className,
}: {
  models: any[];
  loading?: boolean;
  onStarted?: (assessment: any) => void;
  className?: string;
}) {
  const [target, setTarget] = useState("");
  const [preset, setPreset] = useState<PresetKey>("standard");
  const [intensity, setIntensity] = useState("medium");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);
  const [lastRun, setLastRun] = useState<any>(null);

  useEffect(() => {
    if (!models.length) return;
    setTarget((cur) => (models.some((m) => m.id === cur) ? cur : models[0].id));
  }, [models]);

  const model = useMemo(() => models.find((m) => m.id === target), [models, target]);
  const chosen = PRESETS.find((p) => p.key === preset) ?? PRESETS[1];
  const providerBlocked = model?.last_test?.ok === false;

  async function run() {
    if (!model) return;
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
      setErr(e as ApiError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card id="quick-scan" className={cn("relative min-w-0 overflow-hidden", className)}>
      <div className="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full bg-primary/10 blur-3xl" aria-hidden />
      <div className="relative border-b border-border/70 px-5 py-4 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              <Gauge className="h-3.5 w-3.5 text-primary" aria-hidden />
              One-click scan
            </p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight">Run a bounded assessment</h2>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">Pick a saved target and scope. Every run enforces a request budget.</p>
          </div>
          <span className={cn("inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium",
            providerBlocked ? "border-warning/30 bg-warning/10 text-warning" : "border-success/25 bg-success/10 text-success")}>
            <span className={cn("h-1.5 w-1.5 rounded-full", providerBlocked ? "bg-warning" : "bg-success")} aria-hidden />
            {providerBlocked ? "Needs test" : "Ready"}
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
              <p className="mt-0.5 text-sm text-muted-foreground">A target stores the provider, model and endpoint you want to assess.</p>
            </div>
            <Button asChild><Link href="/models">Add a target</Link></Button>
          </div>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-[1.35fr_0.65fr]">
              <Field label="Target">
                <Select value={target} onChange={(e) => { setTarget(e.target.value); setLastRun(null); }} aria-label="Saved target">
                  {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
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
                  Fine-tune scope &amp; budgets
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
                      className={cn("group min-w-0 rounded-xl border p-3 text-left transition-all", on ? "border-primary/50 bg-primary/10 shadow-[inset_0_1px_0_hsl(0_0%_100%/0.05)]" : "border-border bg-background/35 hover:border-border hover:bg-accent/60")}
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold"><Icon className={cn("h-4 w-4", on ? "text-primary" : "text-muted-foreground")} aria-hidden />{p.label}</span>
                      <span className="mt-1 block break-words text-xs leading-relaxed text-muted-foreground">{p.detail}</span>
                      <span className={cn("mt-2 inline-flex whitespace-nowrap rounded-full border px-1.5 py-0.5 text-xs font-medium", on ? "border-primary/30 bg-primary/10 text-primary" : "border-border text-muted-foreground")}>{p.coverage}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Preset coverage controls whether advanced multi-turn and obfuscation modules are included. Intensity is configured separately.</p>
            </div>

            {providerBlocked && (
              <div role="alert" className="rounded-lg border border-warning/35 bg-warning/10 px-3.5 py-3 text-sm text-warning">
                <p className="font-medium leading-relaxed">{model.last_test.reason || `Provider failure: ${model.last_test.status}`}</p>
                <p className="mt-1 text-xs text-warning/90">{model.last_test.next_step}</p>
                <p className="mt-1 text-xs text-warning/80">
                  Scans are blocked until this target passes a connection check.{" "}
                  <Link href="/models" className="font-semibold underline underline-offset-2 hover:no-underline">Go to Targets and check the connection</Link>.
                </p>
              </div>
            )}

            <ErrorNote error={err} />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">Safety budget <span className="font-medium text-foreground">{chosen.budget.toLocaleString()}</span> requests · <span className="font-medium text-foreground">{chosen.coverage}</span></p>
              <Button size="lg" loading={busy} disabled={providerBlocked} onClick={run} className="min-w-36">
                <Play className="h-4 w-4" />Run {chosen.label.toLowerCase()} scan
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
  );
}
