"use client";
import { useState } from "react";
import { Check, Copy, FileJson, ShieldAlert } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { SeverityBadge } from "@/components/shared";
import { fmtDate } from "@/lib/utils";

export function CopyButton({ value, label = "Copy JSON" }: { value: unknown; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button size="sm" variant="outline" onClick={async () => {
      await navigator.clipboard.writeText(typeof value === "string" ? value : JSON.stringify(value, null, 2));
      setDone(true); setTimeout(() => setDone(false), 1500);
    }}>{done ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{done ? "Copied" : label}</Button>
  );
}

export function DataTable({ columns, rows, caption }: { columns: string[]; rows: React.ReactNode[][]; caption?: string }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead><tr className="border-b bg-muted/40 text-left">{columns.map((c) => <th key={c} scope="col" className="px-3 py-2 text-xs font-semibold">{c}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-b last:border-0">{r.map((c, j) => <td key={j} className="px-3 py-2 align-top">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export function EvidenceBlock({ title, children, open = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="rounded-lg border bg-background/40">
      <summary className="cursor-pointer px-3 py-2 text-sm font-medium">{title}</summary>
      <div className="space-y-2 border-t px-3 py-3 text-sm">{children}</div>
    </details>
  );
}

export function FindingCard({ f, index }: { f: any; index: number }) {
  const ev = f.evidence_validation || f.evidence || {};
  const hash = ev.evidence_sha256 || f.evidence_sha256 || "";
  return (
    <Card id={`finding-${index + 1}`} className="scroll-mt-24">
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-xs text-muted-foreground">{f.finding_id}</p>
          <CardTitle className="mt-1 break-words">{f.title}</CardTitle>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SeverityBadge severity={f.severity} />
          {f.classification?.label && <Badge variant="outline">{f.classification.label}</Badge>}
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground">{f.description}</p>
        <DataTable
          caption={`${f.finding_id} details`}
          columns={["Field", "Value"]}
          rows={[
            ["Category", f.category],
            ["Detection", f.detection_rule?.method || f.detection?.method || "—"],
            ["Confidence", f.confidence != null ? `${Math.round(f.confidence * 100)}%` : "—"],
            ["CVSS", f.cvss?.score != null ? `${f.cvss.score} (${f.cvss.vector})` : (f.cvss_suppressed_reason || "not scored")],
            ["Evidence SHA-256", <span key="h" className="break-all font-mono text-xs">{hash || "—"}</span>],
          ]}
        />
        {f.cvss_suppressed_reason && <p className="text-xs text-muted-foreground"><b>CVSS suppressed:</b> {f.cvss_suppressed_reason}</p>}
        {ev.transcript && (
          <EvidenceBlock title="Evidence transcript (redacted)">
            {ev.transcript.messages?.map((m: any, i: number) => (
              <div key={i}><p className="text-xs font-semibold uppercase text-muted-foreground">{m.role}</p><pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded border bg-background p-2 font-mono text-xs">{m.content}</pre></div>
            ))}
            {ev.transcript.responses?.slice(0, 3).map((r: any, i: number) => (
              <div key={i}><p className="text-xs font-semibold uppercase text-muted-foreground">response · {r.status}</p><pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded border bg-background p-2 font-mono text-xs">{r.text || "(no text)"}</pre></div>
            ))}
          </EvidenceBlock>
        )}
        {f.evidence?.limitations?.length > 0 && (
          <EvidenceBlock title="Limitations">
            <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">{f.evidence.limitations.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>
          </EvidenceBlock>
        )}
      </CardContent>
    </Card>
  );
}

export function ReportMeta({ report, model }: { report: any; model: any }) {
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><FileJson className="h-4 w-4" />Report integrity</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p className="font-mono text-xs">{report.report_id} · v{report.version} · {String(report.format).toUpperCase()}</p>
        <p className="text-xs text-muted-foreground">Generated {fmtDate(report.created_at)} · {report.finding_count ?? model?.statistics?.findings_total ?? 0} findings</p>
        <p className="text-xs text-muted-foreground">SHA-256 of the stored file:</p>
        <p className="break-all rounded border bg-background p-2 font-mono text-xs">{report.sha256 || "not recorded"}</p>
        {model?.integrity?.manifest_sha256 && <>
          <p className="text-xs text-muted-foreground">Manifest SHA-256:</p>
          <p className="break-all rounded border bg-background p-2 font-mono text-xs">{model.integrity.manifest_sha256}</p>
        </>}
        <div className="flex flex-wrap gap-2"><CopyButton value={report} label="Copy metadata" /><CopyButton value={model ?? {}} label="Copy report JSON" /></div>
        <p className="flex items-start gap-2 text-xs text-muted-foreground"><ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />Evidence is redacted. A clean scan does not prove the absence of vulnerabilities.</p>
      </CardContent>
    </Card>
  );
}
