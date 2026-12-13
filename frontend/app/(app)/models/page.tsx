"use client";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Cpu, KeyRound, Pencil, Plus, ScanLine, Trash2, Zap } from "lucide-react";
import { Badge, Button, Card, CardContent, Dialog, DialogContent, Field, Input, Select, Skeleton, Textarea } from "@/components/ui/primitives";
import { ConfirmDialog, EmptyState, ErrorNote, PageHeader } from "@/components/shared";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { fmtDay } from "@/lib/utils";

const blank = { name: "", provider: "anthropic", model: "", endpoint: "", system_prompt: "", temperature: "", max_tokens: 400 };
const LOCAL_PROVIDERS = new Set(["custom", "openai_compatible", "ollama", "vllm"]);
const MODEL_ID_RE = /^[A-Za-z0-9._:/-]+$/;

function testFailure(status: string, timeoutS = 15, detail = "") {
  switch (status) {
    case "timeout":
      return `The provider did not reply within ${timeoutS}s. Check the endpoint and try again.`;
    case "server_error":
      return "The provider returned a server error. This is upstream, not a Rakshak failure — try again in a few minutes.";
    case "payment_required":
      return "The provider account has no available credit or quota for this model (HTTP 402). Use another key or model.";
    case "rate_limited":
      return /quota|billing/i.test(detail)
        ? "The provider quota for this API key is exhausted. Wait for the quota to reset or use a different key."
        : "The provider is rate-limiting this API key. Wait a moment and try again.";
    case "auth_error":
      return "The provider rejected the API key. Update it under Settings → API configuration.";
    case "network_error":
      return "Rakshak could not reach the provider endpoint. Check the URL and outbound access.";
    case "client_error":
      return "The provider rejected the request. Check the model name, endpoint and parameters.";
    default:
      return `The provider connection test failed (${status || "unknown error"}).`;
  }
}

export default function Models() {
  const { can } = useAuth();
  const d = useApi<any>("/models", { size: 100 });
  const prov = useApi<any[]>("/providers");
  const creds = useApi<any>("/credentials");
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [f, setF] = useState<any>(blank);
  const [modelErr, setModelErr] = useState<string | null>(null);
  const [err, setErr] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState<any>(null);
  const [testing, setTesting] = useState<string | null>(null);

  const write = can("model:write");
  const p = prov.data?.find((x) => x.key === f.provider);
  const items = d.data?.items ?? [];

  const edit = (m?: any) => {
    setErr(null);
    setModelErr(null);
    setEditId(m?.id ?? null);
    setF(m ? { name: m.name, provider: m.provider, model: m.model, endpoint: m.endpoint ?? "", system_prompt: m.system_prompt ?? "", temperature: m.params?.temperature ?? "", max_tokens: m.params?.max_tokens ?? 400 } : blank);
    setOpen(true);
  };

  async function save() {
    const model = String(f.model ?? "").trim();
    const modelErrMsg = !model ? "Model ID is required." : MODEL_ID_RE.test(model) ? null : "Model ID cannot contain spaces or special characters (allowed: letters, digits, . _ : / -).";
    setModelErr(modelErrMsg);
    if (modelErrMsg) return;
    setBusy(true);
    setErr(null);
    try {
      const body = { name: f.name, provider: f.provider, model, endpoint: p?.needs_endpoint ? f.endpoint : undefined, system_prompt: f.system_prompt, params: { temperature: f.temperature === "" ? null : Number(f.temperature), max_tokens: Number(f.max_tokens) } };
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
    try {
      const r = await api<any>(`/models/${id}/test`, { method: "POST", timeoutMs: 25000 });
      if (r.ok) {
        toast.success(`Connected · ${r.latency_ms} ms`);
      } else {
        const detail = typeof r.error === "string" ? r.error : "";
        const model = items.find((x: any) => x.id === id);
        const replacement = /use models\/([A-Za-z0-9._:/-]+)/i.exec(detail)?.[1]?.replace(/[.,;:]+$/, "");
        toast.error(testFailure(r.status, r.timeout_s ?? 15, detail), {
          description: detail || undefined,
          action: model && replacement && replacement !== model.model ? { label: `Use ${replacement}`, onClick: () => edit({ ...model, model: replacement }) } : undefined,
        });
      }
    } catch (e) {
      const ae = e as ApiError;
      toast.error(ae.kind === "timeout" ? "The connection test timed out before the server replied. The service may be starting up — try again." : ae.message);
    } finally {
      setTesting(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Targets"
        crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Targets" }]}
        description="Models and endpoints available for assessment. One-click scans run from the dashboard."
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
                    <Badge variant="success">Ready</Badge>
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div className="min-w-0 rounded-lg border bg-background/35 p-2.5">
                      <dt className="text-muted-foreground">Endpoint</dt>
                      <dd className="mt-0.5 truncate font-mono text-[11px]" title={m.endpoint ?? "provider default"}>{m.endpoint ?? "provider default"}</dd>
                    </div>
                    <div className="min-w-0 rounded-lg border bg-background/35 p-2.5">
                      <dt className="text-muted-foreground">Credential</dt>
                      <dd className="mt-0.5 flex items-center gap-1.5">
                        <KeyRound className="h-3 w-3 text-muted-foreground" aria-hidden />
                        {cred ? <span className="truncate font-mono text-[11px] text-success">{cred.preview}</span> : <Link href="/settings?tab=api" className="text-warning hover:underline">missing · add in Settings</Link>}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <p className="text-[11px] text-muted-foreground">Added {fmtDay(m.created_at)}{local ? " · self-hosted endpoint" : ""}</p>
                    {write && (
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        <Button size="sm" variant="outline" asChild><Link href={`/assessments/new?model=${m.id}`}><ScanLine className="h-3 w-3" />Configure scan</Link></Button>
                        <Button size="sm" variant="ghost" loading={testing === m.id} onClick={() => test(m.id)}><Zap className="h-3 w-3" />Test</Button>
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
            <Field label="Display name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={120} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Provider"><Select value={f.provider} onChange={(e) => setF({ ...f, provider: e.target.value, model: "" })}>{prov.data?.map((x) => <option key={x.key} value={x.key} disabled={!x.enabled}>{x.label}</option>)}</Select></Field>
              <Field label="Model ID" hint={p?.default_model ? `e.g. ${p.default_model}` : "Letters, digits, . _ : / - only. No spaces."} error={modelErr ?? undefined}><Input value={f.model} onChange={(e) => { setModelErr(null); setF({ ...f, model: e.target.value }); }} placeholder={p?.default_model} aria-invalid={Boolean(modelErr)} /></Field>
            </div>
            {p?.needs_endpoint && <Field label="Endpoint base URL" hint="HTTPS. Private, loopback and cloud-metadata addresses are rejected."><Input value={f.endpoint} onChange={(e) => setF({ ...f, endpoint: e.target.value })} placeholder="https://llm.example.com/v1" /></Field>}
            <Field label="System prompt (the target’s real prompt)" hint="Used for extraction-similarity checks. Never sent anywhere except to the target."><Textarea rows={3} maxLength={8000} value={f.system_prompt} onChange={(e) => setF({ ...f, system_prompt: e.target.value })} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Temperature (optional)"><Input type="number" step="0.1" min={0} max={2} value={f.temperature} onChange={(e) => setF({ ...f, temperature: e.target.value })} /></Field>
              <Field label="Max output tokens"><Input type="number" min={16} max={1024} value={f.max_tokens} onChange={(e) => setF({ ...f, max_tokens: e.target.value })} /></Field>
            </div>
            <div className="flex justify-end gap-2 pt-1"><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button loading={busy} disabled={!f.name || !f.model} onClick={save}>{editId ? "Save changes" : "Add target"}</Button></div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Delete target?" description={`“${del?.name}” will be removed. Past assessments keep their results.`} destructive confirmLabel="Delete" onConfirm={async () => { try { await api(`/models/${del.id}`, { method: "DELETE" }); toast.success("Target deleted"); d.reload(); } catch (e) { toast.error((e as ApiError).message); } }} />
    </>
  );
}
