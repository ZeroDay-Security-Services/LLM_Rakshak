"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Cable, Cpu, KeyRound, Pencil, Plus, ScanLine, Trash2, Zap } from "lucide-react";
import { Badge, Button, Card, CardContent, Dialog, DialogContent, Field, Input, Select, Skeleton, Textarea } from "@/components/ui/primitives";
import { NumericField } from "@/components/numeric-field";
import { ConfirmDialog, EmptyState, ErrorNote, PageHeader } from "@/components/shared";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { cleanLine, cleanText, fmtDay, wholeNumber } from "@/lib/utils";

const blank = { name: "", provider: "anthropic", model: "", endpoint: "", system_prompt: "", temperature: "", max_tokens: 400, timeout_s: "" };
const LOCAL_PROVIDERS = new Set(["custom", "openai_compatible", "ollama", "vllm"]);
const MODEL_ID_RE = /^[A-Za-z0-9._:/-]+$/;
const DEFAULT_TEST_TIMEOUT = 30;
const MAX_TEST_TIMEOUT = 60;

function testFailure(status: string, timeoutS = DEFAULT_TEST_TIMEOUT, detail = "") {
  switch (status) {
    case "timeout":
      return `The provider did not reply within ${timeoutS}s. Retry, or raise this target's request timeout.`;
    case "server_error":
      return "The provider returned a server error. This is upstream, not a Rakshak failure — try again in a few minutes.";
    case "payment_required":
      return "The provider account has no available credit or quota for this model (HTTP 402). Add credits or use another key/model.";
    case "rate_limited":
      return /quota|billing|insufficient|credit|exhaust/i.test(detail)
        ? "The provider quota for this key is exhausted (HTTP 429). Waiting a few seconds will not help — check the plan/quota in the provider console or use a different key."
        : "The provider is rate-limiting this key (HTTP 429). Wait for its Retry-After window, then try again.";
    case "auth_error":
      return "The provider rejected the API key (HTTP 401/403). Update it under Settings → API configuration.";
    case "network_error":
      return "Rakshak could not reach the provider endpoint. Check the URL and outbound access.";
    case "client_error":
      return /classif|moderation/i.test(detail)
        ? "This model only classifies text. It cannot answer chat messages, so a scan cannot test it. Use an instruction or chat model instead."
        : "The provider rejected the request. Check the model name, endpoint and parameters.";
    default:
      return `The provider connection test failed (${status || "unknown error"}).`;
  }
}

function testNextStep(status: string, next?: string | null) {
  if (next) return next;
  if (status === "payment_required") return "Add credits or enable billing in the provider console, then check the connection again.";
  if (status === "rate_limited") return "Check the plan/quota in the provider console (or wait for Retry-After), then check the connection again.";
  if (status === "timeout") return "Raise the request timeout below, or retry; then check the connection again.";
  if (status === "auth_error") return "Update the API key under Settings → API configuration, then check the connection again.";
  return "Fix the provider configuration, then check the connection again.";
}

export default function Models() {
  const router = useRouter();
  const { can } = useAuth();
  const d = useApi<any>("/models", { size: 100 });
  const prov = useApi<any[]>("/providers");
  const creds = useApi<any>("/credentials");
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [f, setF] = useState<any>(blank);
  const [modelErr, setModelErr] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});
  const [err, setErr] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState<any>(null);
  const [testing, setTesting] = useState<string | null>(null);
  const [scanning, setScanning] = useState<string | null>(null);

  const write = can("model:write");
  const p = prov.data?.find((x) => x.key === f.provider);
  const items = d.data?.items ?? [];

  const edit = (m?: any) => {
    setErr(null);
    setModelErr(null);
    setEditId(m?.id ?? null);
    setFieldErr({});
    setF(m ? { name: m.name, provider: m.provider, model: m.model, endpoint: m.endpoint ?? "", system_prompt: m.system_prompt ?? "", temperature: m.params?.temperature ?? "", max_tokens: m.params?.max_tokens ?? 400, timeout_s: m.params?.timeout_s ?? "" } : blank);
    setOpen(true);
  };

  async function save() {
    const model = cleanLine(f.model);
    const modelErrMsg = !model ? "Model ID is required." : MODEL_ID_RE.test(model) ? null : "Model ID cannot contain spaces or special characters (allowed: letters, digits, . _ : / -).";
    setModelErr(modelErrMsg);
    const errors: Record<string, string> = {};
    if (!cleanLine(f.name)) errors.name = "Display name is required.";
    const temp = f.temperature === "" ? null : Number(f.temperature);
    if (temp !== null && (!Number.isFinite(temp) || temp < 0 || temp > 2)) errors.temperature = "Use a number from 0 to 2.";
    const maxTokens = wholeNumber(f.max_tokens, 16, 1024);
    if (maxTokens === null) errors.max_tokens = "Use a whole number from 16 to 1,024.";
    const timeoutS = f.timeout_s === "" ? null : wholeNumber(f.timeout_s, 5, 120);
    if (f.timeout_s !== "" && timeoutS === null) errors.timeout_s = "Use a whole number from 5 to 120.";
    setFieldErr(errors);
    if (modelErrMsg || Object.keys(errors).length) return;
    setBusy(true);
    setErr(null);
    try {
      const body = { name: cleanLine(f.name), provider: f.provider, model, endpoint: p?.needs_endpoint ? cleanLine(f.endpoint) : undefined, system_prompt: cleanText(f.system_prompt), params: { temperature: temp, max_tokens: maxTokens, timeout_s: timeoutS } };
      await api(editId ? `/models/${editId}` : "/models", { method: editId ? "PUT" : "POST", body });
      toast.success(editId ? "Target updated" : "Target added");
      setOpen(false);
      d.reload();
    } catch (e) {
      setErr(e as ApiError);
    } finally {
      setBusy(false);
    }
  }

  async function test(id: string) {
    setTesting(id);
    const model = items.find((x: any) => x.id === id);
    const timeoutS = Math.min(Number(model?.params?.timeout_s ?? DEFAULT_TEST_TIMEOUT), MAX_TEST_TIMEOUT);
    try {
      const r = await api<any>(`/models/${id}/test`, { method: "POST", timeoutMs: Math.ceil((timeoutS + 10) * 1000) });
      if (r.ok) {
        toast.success(`Connected · ${r.latency_ms} ms`, { description: "Connection check passed. You can run a scan now." });
      } else {
        const detail = typeof r.error === "string" ? r.error : "";
        const replacement = /use models\/([A-Za-z0-9._:/-]+)/i.exec(detail)?.[1]?.replace(/[.,;:]+$/, "");
        toast.error(r.reason || testFailure(r.status, r.timeout_s ?? timeoutS, detail), {
          description: [detail, testNextStep(r.status, r.next_step)].filter(Boolean).join(" — "),
          action: model && replacement && replacement !== model.model ? { label: `Use ${replacement}`, onClick: () => edit({ ...model, model: replacement }) } : undefined,
        });
      }
      d.reload();
    } catch (e) {
      const ae = e as ApiError;
      toast.error(ae.kind === "timeout" ? "The connection check timed out before the server replied. The service may be starting up — try again." : ae.message);
    } finally {
      setTesting(null);
    }
  }

  async function runScan(id: string) {
    setScanning(id);
    try {
      // A real scan from the target card: quick preset at low intensity keeps it
      // fast and bounded, while still exercising the provider and detectors.
      const a = await api<any>("/assessments/quick", {
        method: "POST",
        body: { model_config_id: id, preset: "quick", intensity: "low" },
      });
      toast.success("Test scan started", { description: "Opening the live results…" });
      router.push(`/assessments/${a.id}`);
    } catch (e) {
      const ae = e as ApiError;
      if (ae.status === 409) {
        toast.error(ae.message, { description: "Run Check connection first. The exact provider reason is shown on the target card." });
        d.reload();
      } else {
        toast.error(ae.message);
      }
    } finally {
      setScanning(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Targets"
        crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Targets" }]}
        description="Models and endpoints available for assessment. Run a quick scan or check the provider connection from each card."
        actions={<>
          {items.length > 0 && <Button variant="outline" asChild><Link href="/dashboard#quick-scan"><Zap className="h-4 w-4" />Run a scan</Link></Button>}
          {write && <Button onClick={() => edit()}><Plus className="h-4 w-4" />Add target</Button>}
        </>}
      />

      {d.error ? (
        <ErrorNote error={d.error} onRetry={d.reload} />
      ) : d.loading && !d.data ? (
        <div className="grid gap-4 lg:grid-cols-2">{[...Array(2)].map((_, i) => <Skeleton key={i} className="h-64" />)}</div>
      ) : !items.length ? (
        <EmptyState icon={Cpu} title="No targets configured" description="Add the model or endpoint you want to test. API keys are managed in Settings." action={write && <Button onClick={() => edit()}>Add target</Button>} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((m: any) => {
            const local = LOCAL_PROVIDERS.has(m.provider);
            const cred = creds.data?.[m.credential_provider];
            const lastTest = m.last_test;
            const failed = lastTest?.ok === false;
            return (
              <Card key={m.id} className="flex flex-col">
                <CardContent className="flex flex-1 flex-col p-5 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary"><Cpu className="h-5 w-5" aria-hidden /></span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{m.name}</p>
                        <p className="truncate font-mono text-xs text-muted-foreground">{m.provider}/{m.model}</p>
                      </div>
                    </div>
                    <Badge variant={failed ? "danger" : "success"}>{failed ? "Provider error" : "Ready"}</Badge>
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div className="min-w-0 rounded-lg border bg-background/35 p-2.5">
                      <dt className="text-muted-foreground">Endpoint</dt>
                      <dd className="mt-0.5 truncate font-mono text-xs" title={m.endpoint ?? "provider default"}>{m.endpoint ?? "provider default"}</dd>
                    </div>
                    <div className="min-w-0 rounded-lg border bg-background/35 p-2.5">
                      <dt className="text-muted-foreground">Credential</dt>
                      <dd className="mt-0.5 flex items-center gap-1.5">
                        <KeyRound className="h-3 w-3 text-muted-foreground" aria-hidden />
                        {cred ? <span className="truncate font-mono text-xs text-success">{cred.preview}</span> : <Link href="/settings?tab=api" className="text-warning hover:underline">missing · add in Settings</Link>}
                      </dd>
                    </div>
                  </dl>

                  {failed && (
                    <div role="alert" className="mt-3 rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-xs text-danger">
                      <p className="font-medium leading-relaxed">{lastTest.reason || testFailure(lastTest.status ?? "error", lastTest.timeout_s ?? DEFAULT_TEST_TIMEOUT, lastTest.error ?? "")}</p>
                      <p className="mt-1 text-danger/80">{testNextStep(lastTest.status ?? "error", lastTest.next_step)}</p>
                      <p className="mt-1 text-danger/70">Scans are blocked until a connection check passes.</p>
                      {write && <Button size="sm" variant="outline" className="mt-2 h-7 border-danger/30 text-danger hover:bg-danger/10" loading={testing === m.id} onClick={() => test(m.id)}><Cable className="h-3 w-3" />Re-check connection</Button>}
                    </div>
                  )}

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <p className="text-xs text-muted-foreground">Added {fmtDay(m.created_at)}{local ? " · self-hosted endpoint" : ""}</p>
                    {write && (
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        <Button size="sm" variant="outline" asChild><Link href={`/assessments/new?model=${m.id}`}><ScanLine className="h-3 w-3" />Configure scan</Link></Button>
                        <Button size="sm" loading={scanning === m.id} disabled={failed} onClick={() => runScan(m.id)} title={failed ? "Run Check connection first" : "Run a quick low-intensity scan"}><Zap className="h-3 w-3" />Run scan</Button>
                        <Button size="sm" variant="ghost" loading={testing === m.id} onClick={() => test(m.id)} title="Check the provider endpoint and API key without running a scan"><Cable className="h-3 w-3" />Check</Button>
                        <Button size="icon" variant="ghost" onClick={() => edit(m)} aria-label={`Edit ${m.name}`}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="icon" variant="ghost" onClick={() => setDel(m)} aria-label={`Delete ${m.name}`}><Trash2 className="h-3.5 w-3.5 text-danger" /></Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={editId ? "Edit target" : "Add target"} description="Credentials are read from Settings.">
          <div className="space-y-3">
            <ErrorNote error={err} />
            <Field label="Display name" error={fieldErr.name}><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={120} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Provider"><Select value={f.provider} onChange={(e) => setF({ ...f, provider: e.target.value, model: "" })}>{prov.data?.map((x) => <option key={x.key} value={x.key} disabled={!x.enabled}>{x.label}</option>)}</Select></Field>
              <Field label="Model ID" hint={p?.default_model ? `e.g. ${p.default_model}` : "Letters, digits, . _ : / - only. No spaces."} error={modelErr ?? undefined}><Input value={f.model} onChange={(e) => { setModelErr(null); setF({ ...f, model: e.target.value }); }} placeholder={p?.default_model} aria-invalid={Boolean(modelErr)} /></Field>
            </div>
            {p?.needs_endpoint && <Field label="Endpoint base URL" hint="HTTPS. Private, loopback and cloud-metadata addresses are rejected."><Input value={f.endpoint} onChange={(e) => setF({ ...f, endpoint: e.target.value })} placeholder="https://llm.example.com/v1" /></Field>}
            <Field label="System prompt (the target’s real prompt)" hint="Used for extraction-similarity checks. Never sent anywhere except to the target."><Textarea rows={3} maxLength={8000} value={f.system_prompt} onChange={(e) => setF({ ...f, system_prompt: e.target.value })} /></Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <NumericField label="Temperature (optional)" value={String(f.temperature ?? "")} onChange={(v) => setF({ ...f, temperature: v })} decimal min={0} max={2} step={0.1} optional error={fieldErr.temperature} />
              <NumericField label="Max output tokens" value={String(f.max_tokens ?? "")} onChange={(v) => setF({ ...f, max_tokens: v })} min={16} max={1024} required error={fieldErr.max_tokens} />
              <NumericField label="Request timeout" value={String(f.timeout_s ?? "")} onChange={(v) => setF({ ...f, timeout_s: v })} min={5} max={120} unit="seconds" optional hint={`Default ${DEFAULT_TEST_TIMEOUT}s; connection test is capped at ${MAX_TEST_TIMEOUT}s.`} placeholder={String(DEFAULT_TEST_TIMEOUT)} error={fieldErr.timeout_s} />
            </div>
            <div className="flex justify-end gap-2 pt-1"><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button loading={busy} disabled={!cleanLine(f.name) || !cleanLine(f.model)} onClick={save}>{editId ? "Save changes" : "Add target"}</Button></div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Delete target?" description={`“${del?.name}” will be removed. Past assessments keep their results.`} destructive confirmLabel="Delete" onConfirm={async () => { try { await api(`/models/${del.id}`, { method: "DELETE" }); toast.success("Target deleted"); d.reload(); } catch (e) { toast.error((e as ApiError).message); } }} />
    </>
  );
}
