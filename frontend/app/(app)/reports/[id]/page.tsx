"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui/primitives";
import { EmptyState, PageHeader, SeverityBadge } from "@/components/shared";
import { DataTable, FindingCard, ReportMeta } from "@/components/report-view";
import { useApi } from "@/lib/hooks";

export default function ReportViewer() {
  const { id } = useParams<{ id: string }>();
  const r = useApi<any>(`/reports/${id}`);
  const model = useApi<any>(r.data ? `/assessments/${r.data.assessment_id}/reports/preview?format=json&inline=1` : null);
  if (r.error) return <EmptyState icon={FileText} title="Report not found" action={<Button asChild variant="outline"><Link href="/reports">Back to reports</Link></Button>} />;
  if (!r.data) return <div className="space-y-4"><Skeleton className="h-8 w-72" /><Skeleton className="h-72" /></div>;
  const m = model.data;
  const findings: any[] = m?.findings ?? [];
  const sections = [["summary", "Summary"], ["integrity", "Integrity"], ...findings.map((f, i) => [`finding-${i + 1}`, f.finding_id || `Finding ${i + 1}`])];
  return (
    <>
      <PageHeader title={r.data.name || "Assessment report"} crumbs={[{ label: "Reports", href: "/reports" }, { label: r.data.report_id }]} description={`${r.data.report_id} · version ${r.data.version} · ${String(r.data.format).toUpperCase()}`} actions={<Button asChild variant="outline"><Link href="/reports"><ArrowLeft className="h-4 w-4" />All reports</Link></Button>} />
      <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <Card><CardHeader><CardTitle className="text-sm">Contents</CardTitle></CardHeader><CardContent>
            <nav aria-label="Report contents"><ol className="space-y-1.5 text-sm">{sections.map(([anchor, label]) => <li key={anchor}><a className="text-muted-foreground hover:text-foreground" href={`#${anchor}`}>{label}</a></li>)}</ol></nav>
          </CardContent></Card>
        </aside>
        <div className="min-w-0 space-y-5">
          <section id="summary" className="scroll-mt-24 space-y-4">
            {!m ? <Skeleton className="h-40" /> : <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Posture score</p><p className="mt-1 text-3xl font-semibold tabular-nums">{m.score?.overall ?? "—"}</p></CardContent></Card>
                <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Tests</p><p className="mt-1 text-3xl font-semibold tabular-nums">{m.statistics?.tests?.total ?? 0}</p></CardContent></Card>
                <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Findings</p><p className="mt-1 text-3xl font-semibold tabular-nums">{m.statistics?.findings_total ?? findings.length}</p></CardContent></Card>
                <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Coverage</p><p className="mt-1 text-3xl font-semibold tabular-nums">{m.score?.coverage != null ? `${Math.round(m.score.coverage * 100)}%` : "—"}</p></CardContent></Card>
              </div>
              <Card><CardHeader><CardTitle>Severity breakdown</CardTitle></CardHeader><CardContent className="flex flex-wrap gap-2">
                {["critical", "high", "medium", "low", "info"].map((s) => <span key={s} className="flex items-center gap-1.5"><SeverityBadge severity={s} /><span className="text-sm tabular-nums text-muted-foreground">{m.statistics?.severity?.[s] ?? 0}</span></span>)}
              </CardContent></Card>
              {m.tests?.length > 0 && <Card><CardHeader><CardTitle>Test results</CardTitle></CardHeader><CardContent>
                <DataTable caption="Every test and result" columns={["Test", "Category", "Result", "Confidence"]} rows={m.tests.slice(0, 200).map((t: any) => [t.attack_id, t.category, t.status, t.confidence != null ? `${Math.round(t.confidence * 100)}%` : "—"])} />
              </CardContent></Card>}
            </>}
          </section>
          <section id="integrity" className="scroll-mt-24"><ReportMeta report={r.data} model={m} /></section>
          {findings.map((f, i) => <section key={f.finding_id || i} id={`finding-${i + 1}`} className="scroll-mt-24"><FindingCard f={f} index={i} /></section>)}
          {m && findings.length === 0 && <Card><CardContent className="p-6 text-sm text-muted-foreground">No findings. Check test coverage and inconclusive results; a clean report does not prove the absence of vulnerabilities.</CardContent></Card>}
        </div>
      </div>
    </>
  );
}
