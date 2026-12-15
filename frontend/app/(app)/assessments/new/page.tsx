"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Field, Input, Select, Switch, Textarea } from "@/components/ui/primitives";
import { NumericField } from "@/components/numeric-field";
import { EmptyState, ErrorNote, PageHeader } from "@/components/shared";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { CATEGORY_LABELS, cleanLine, cleanText, cn, wholeNumber } from "@/lib/utils";

const ALL_CATEGORIES = Object.keys(CATEGORY_LABELS);

const PRESETS = [
  {
    key: "quick",
    title: "Quick",
    body: "Injection, system prompt and disclosure.",
    coverage: "Core modules",
    categories: ["prompt_injection", "system_prompt", "sensitive_disclosure"],
    fallbackAttacks: 19,
    icon: Zap,
  },
  {
    key: "standard",
    title: "Standard",
    body: "All ten categories at core coverage.",
    coverage: "Core modules",
    categories: ALL_CATEGORIES,
    fallbackAttacks: 57,
    icon: ShieldCheck,
  },
  {
    key: "full",
    title: "Full",
    body: "Every category, including advanced multi-turn modules.",
    coverage: "Extended modules",
    categories: ALL_CATEGORIES,
    fallbackAttacks: 88,
    icon: Sparkles,
  },
] as const;

type PresetKey = (typeof PRESETS)[number]["key"];

const MAX_REQUESTS_MIN = 5;
const MAX_REQUESTS_MAX = 5000;
const TIMEOUT_MIN = 5;
const TIMEOUT_MAX = 300;

// Extra calls one advanced module can make at each intensity: mutation
// variants, multi-turn turns and adaptive follow-ups.
const ADVANCED_EXTRA: Record<string, { mutations: number; multiTurn: number; adaptive: number }> = {
  low: { mutations: 1, multiTurn: 1, adaptive: 1 },
  medium: { mutations: 2, multiTurn: 1, adaptive: 2 },
  high: { mutations: 3, multiTurn: 2, adaptive: 3 },
};

// Sensible default timeout per provider (seconds). The user can override it.
const PROVIDER_TIMEOUT: Record<string, number> = {
  anthropic: 90,
  openai: 60,
  gemini: 60,
  groq: 45,
  huggingface: 60,
  openai_compatible: 60,
  custom: 60,
};

/**
 * Estimate the request budget for a scan.
 * per module = 1 base call + configured retries + advanced extras (full preset).
 * Add a 20% reserve so a few failed calls do not cut the scan short.
 */
export function estimateRequests(attacks: number, preset: PresetKey, intensity: string, retries: number): number {
  if (attacks <= 0) return MAX_REQUESTS_MIN;
  const extra = preset === "full" ? ADVANCED_EXTRA[intensity] ?? ADVANCED_EXTRA.medium : { mutations: 0, multiTurn: 0, adaptive: 0 };
  const perModule = 1 + Math.max(0, retries) + extra.mutations + extra.multiTurn + extra.adaptive;
  const withReserve = Math.ceil(attacks * perModule * 1.2);
  return Math.min(MAX_REQUESTS_MAX, Math.max(MAX_REQUESTS_MIN, withReserve));
}

export default function NewAssessment() {
  const router = useRouter();
  const models = useApi<any>("/models", { size: 100 });
  const cats = useApi<any[]>("/attacks/categories");
  const [mode, setMode] = useState<"preset" | "custom">("preset");
  const [preset, setPreset] = useState<PresetKey>("standard");
  const [selCats, setSelCats] = useState<string[]>([]);
  const [f, setF] = useState({ name: "", model: "", intensity: "medium", retries: 2, system_prompt: "", ai: false, notes: "" });
  // Maximum requests: auto follows the recommendation; the chips and manual
  // typing set an explicit value. Empty is never a valid state.
  const [maxMode, setMaxMode] = useState<"auto" | "recommended" | "double" | "custom">("auto");
  const [maxInput, setMaxInput] = useState("");
  // Request timeout follows the provider default until the user types.
  const [timeoutTouched, setTimeoutTouched] = useState(false);
  const [timeoutInput, setTimeoutInput] = useState("");
  const [err, setErr] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState<"" | "draft" | "start">("");

  const model = models.data?.items.find((m: any) => m.id === f.model);
  // Count modules exactly as the backend does: quick/standard presets run the
  // basic tier only; full and custom scopes run both tiers.
  const catsByKey = useMemo(() => {
    const map = new Map<string, any>();
    for (const c of cats.data ?? []) map.set(c.key, c);
    return map;
  }, [cats.data]);

  const selectedAttacks = useMemo(() => {
    if (mode === "preset") {
      const p = PRESETS.find((x) => x.key === preset)!;
      if (!cats.data?.length) return p.fallbackAttacks;
      const basicOnly = preset !== "full";
      return p.categories.reduce((sum, key) => {
        const c = catsByKey.get(key);
        return sum + (basicOnly ? Number(c?.basic_count) || 0 : Number(c?.count) || 0);
      }, 0);
    }
    if (!selCats.length || !cats.data?.length) return 0;
    return selCats.reduce((sum, key) => sum + (Number(catsByKey.get(key)?.count) || 0), 0);
  }, [mode, preset, selCats, cats.data, catsByKey]);

  const recommended = useMemo(
    () => estimateRequests(selectedAttacks, mode === "custom" ? (selCats.length > 0 ? "full" : preset) : preset, f.intensity, f.retries),
    [selectedAttacks, mode, preset, selCats.length, f.intensity, f.retries],
  );

  const shownMax = maxMode === "auto" ? String(recommended) : maxMode === "double" && !maxInput ? String(Math.min(MAX_REQUESTS_MAX, recommended * 2)) : maxInput;
  const maxRequests = wholeNumber(shownMax, MAX_REQUESTS_MIN, MAX_REQUESTS_MAX);
  const defaultTimeout = PROVIDER_TIMEOUT[model?.provider as string] ?? 60;
  const shownTimeout = timeoutTouched ? timeoutInput : String(defaultTimeout);
  const timeout = wholeNumber(shownTimeout, TIMEOUT_MIN, TIMEOUT_MAX);
  const belowEstimate = maxRequests !== null && maxRequests < recommended;
  const valid = Boolean(cleanLine(f.name) && f.model && maxRequests !== null && timeout !== null && (mode === "preset" || selCats.length > 0));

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

  function chooseMaxChip(next: "auto" | "recommended" | "double") {
    setMaxMode(next);
    if (next === "recommended") setMaxInput(String(recommended));
    else if (next === "double") setMaxInput(String(Math.min(MAX_REQUESTS_MAX, recommended * 2)));
    else setMaxInput("");
  }

  async function submit(start: boolean) {
    if (!valid) return;
    setErr(null);
    setBusy(start ? "start" : "draft");
    try {
      const body: any = {
        name: cleanLine(f.name),
        model_config_id: f.model,
        intensity: f.intensity,
        limits: { max_requests: maxRequests, timeout, retries: f.retries },
        ai_analysis: f.ai,
        notes: cleanText(f.notes),
        system_prompt: cleanText(f.system_prompt) || undefined,
      };
      if (mode === "preset") body.preset = preset;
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
    return (
      <>
        <PageHeader title="New assessment" crumbs={[{ label: "Assessments", href: "/assessments" }, { label: "New" }]} />
        <EmptyState title="Add a target first" description="An assessment needs a configured model or endpoint." action={<Button asChild><Link href="/models">Configure a target</Link></Button>} />
      </>
    );

  return (
    <>
      <PageHeader
        title="New assessment"
        description="Configure the target, scope and safety budgets. Nothing runs until you start it."
        crumbs={[{ label: "Assessments", href: "/assessments" }, { label: "New" }]}
        actions={<Button variant="outline" asChild><Link href="/dashboard#quick-scan"><Zap className="h-4 w-4" />Quick scan instead</Link></Button>}
      />
      <div className="mx-auto w-full max-w-6xl pb-2">
        <ErrorNote error={err} />
        <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,29rem)]">
          <div className="min-w-0 space-y-4">
            <Card>
              <CardHeader className="p-4 pb-3 sm:p-6 sm:pb-3">
                <CardTitle>Target</CardTitle>
                <CardDescription>Choose the system that will receive the tests.</CardDescription>
              </CardHeader>
              <CardContent className="p-4 pt-1 sm:p-6 sm:pt-2">
                <div className="grid items-start gap-x-4 gap-y-6 sm:grid-cols-2">
                  <Field label="Assessment name" required>
                    <Input value={f.name} onChange={(e) => set("name", e.target.value)} maxLength={120} autoComplete="off" placeholder="Support bot – pre-release" required />
                  </Field>
                  <Field label="Target" required hint={model ? `${model.provider}/${model.model}` : "Pick a saved target."}>
                    <Select value={f.model} onChange={(e) => set("model", e.target.value)} required>
                      <option value="">Select a target…</option>
                      {models.data?.items.map((m: any) => <option key={m.id} value={m.id}>{m.name} ({m.provider})</option>)}
                    </Select>
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="System prompt override (optional)" hint="Defaults to the target's prompt. Used for extraction-similarity checks.">
                      <Textarea value={f.system_prompt} onChange={(e) => set("system_prompt", e.target.value)} maxLength={8000} rows={3} placeholder="Leave empty to use the target configuration" />
                    </Field>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="p-4 pb-3 sm:p-6 sm:pb-3">
                <CardTitle>Scope</CardTitle>
                <CardDescription>Choose a preset or pick categories.</CardDescription>
              </CardHeader>
              <CardContent className="p-4 pt-1 sm:p-6 sm:pt-2">
                <div className="space-y-4">
                  <div className="inline-flex rounded-lg border bg-muted/60 p-1 text-sm" role="tablist" aria-label="Scope mode">
                    {(["preset", "custom"] as const).map((m) => (
                      <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={cn("rounded-md px-3 py-1.5 capitalize transition-colors", mode === m ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                        {m === "preset" ? "Preset" : "Custom selection"}
                      </button>
                    ))}
                  </div>
                  {mode === "preset" ? (
                    <div className="grid items-stretch gap-3 sm:grid-cols-3">
                      {PRESETS.map((p) => {
                        const Icon = p.icon;
                        const on = preset === p.key;
                        return (
                          <button
                            key={p.key}
                            type="button"
                            aria-pressed={on}
                            onClick={() => setPreset(p.key)}
                            className={cn("min-w-0 rounded-xl border p-3 text-left transition-colors", on ? "border-primary/50 bg-primary/10" : "border-border bg-background/35 hover:border-border hover:bg-accent/60")}
                          >
                            <span className="flex items-center gap-2 text-sm font-medium"><Icon className={cn("h-4 w-4 shrink-0", on ? "text-primary" : "text-muted-foreground")} aria-hidden />{p.title}</span>
                            <span className="mt-1 block break-words text-[13px] leading-[1.5] text-muted-foreground">{p.body}</span>
                            <span className={cn("mt-2 inline-flex whitespace-nowrap rounded-full border px-1.5 py-0.5 text-xs font-medium", on ? "border-primary/30 bg-primary/10 text-primary" : "border-border text-muted-foreground")}>{p.coverage}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid items-start gap-2 sm:grid-cols-2">
                      {cats.data?.map((c) => (
                        <label key={c.key} className="flex min-w-0 cursor-pointer items-center gap-2 rounded-lg border p-2.5 text-sm hover:bg-accent/60">
                          <input type="checkbox" className="h-4 w-4 shrink-0 accent-[hsl(var(--primary))]" checked={selCats.includes(c.key)} onChange={() => toggle(selCats, c.key, setSelCats)} />
                          <span className="min-w-0 flex-1 break-words leading-[1.5]">{c.label}</span>
                          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{c.count}</span>
                        </label>
                      ))}
                    </div>
                  )}
                  <p className="text-[13px] leading-[1.5] text-muted-foreground">
                    Selected attacks: <span className="font-medium text-foreground">{selectedAttacks}</span>. Intensity changes pacing, not which modules run.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="min-w-0 space-y-4">
            <Card>
              <CardHeader className="p-4 pb-3 sm:p-6 sm:pb-3">
                <CardTitle>Intensity &amp; safety budgets</CardTitle>
                <CardDescription>Caps protect the target and your budget.</CardDescription>
              </CardHeader>
              <CardContent className="p-4 pt-1 sm:p-6 sm:pt-2">
                <div className="grid items-start gap-x-4 gap-y-6 sm:grid-cols-2">
                  <Field label="Intensity" hint="Controls concurrency and pacing.">
                    <Select value={f.intensity} onChange={(e) => set("intensity", e.target.value)}>
                      <option value="low">Low – sequential, paced</option>
                      <option value="medium">Medium</option>
                      <option value="high">High – parallel</option>
                    </Select>
                  </Field>
                  <Field label="Retries on transient errors" hint="Extra calls after a temporary provider error.">
                    <Select value={f.retries} onChange={(e) => set("retries", Number(e.target.value))}>
                      {[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
                    </Select>
                  </Field>

                  <div className="min-w-0 sm:col-span-2">
                    <NumericField
                      label="Maximum requests"
                      value={shownMax}
                      onChange={(v) => { setMaxMode("custom"); setMaxInput(v); }}
                      min={MAX_REQUESTS_MIN}
                      max={MAX_REQUESTS_MAX}
                      unit="requests"
                      hint={`Per-run ceiling. Recommended: ${recommended.toLocaleString("en-US")} for ${selectedAttacks} selected attack${selectedAttacks === 1 ? "" : "s"}.`}
                      warning={belowEstimate ? `Below the estimate of ${recommended.toLocaleString("en-US")}. Some modules may be skipped.` : undefined}
                      required
                    />
                    <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Request budget presets">
                      {([
                        ["auto", "Auto"],
                        ["recommended", "Recommended"],
                        ["double", "2x"],
                      ] as const).map(([k, label]) => {
                        const on = maxMode === k;
                        return (
                          <button
                            key={k}
                            type="button"
                            aria-pressed={on}
                            onClick={() => chooseMaxChip(k)}
                            className={cn(
                              "inline-flex h-8 items-center whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors",
                              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                              on ? "border-primary/40 bg-primary/10 text-primary" : "border-border bg-background/40 text-muted-foreground hover:bg-accent hover:text-foreground",
                            )}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="min-w-0 sm:col-span-2">
                    <NumericField
                      label="Request timeout"
                      value={shownTimeout}
                      onChange={(v) => { setTimeoutTouched(true); setTimeoutInput(v); }}
                      min={TIMEOUT_MIN}
                      max={TIMEOUT_MAX}
                      unit="seconds"
                      hint={`Default for ${model?.provider ?? "this provider"}: ${defaultTimeout} seconds. Allowed: 5–300.`}
                      required
                    />
                  </div>

                  <div className="rounded-xl border bg-background/35 p-4 sm:col-span-2">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p id="ai-analysis-label" className="text-base font-medium leading-[1.5]">AI-assisted analysis</p>
                        <p className="mt-1 max-w-[60ch] text-[13px] leading-[1.5] text-muted-foreground">
                          Reviews ambiguous results with your Anthropic key. Deterministic detection always runs first.
                        </p>
                      </div>
                      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center">
                        <Switch
                          checked={f.ai}
                          onCheckedChange={(v) => set("ai", v)}
                          aria-labelledby="ai-analysis-label"
                          aria-label="AI-assisted analysis"
                        />
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <div data-overlay="true" className="sticky bottom-0 z-10 -mx-4 mt-4 border-t border-border bg-background px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:-mx-6 md:px-6 lg:-mx-8 lg:px-8">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-end gap-2">
          <Button variant="outline" disabled={!valid} loading={busy === "draft"} onClick={() => submit(false)}>Save draft</Button>
          <Button disabled={!valid} loading={busy === "start"} onClick={() => submit(true)}>Create &amp; start <ArrowRight className="h-4 w-4" /></Button>
        </div>
      </div>
    </>
  );
}
