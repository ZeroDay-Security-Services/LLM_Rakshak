"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Download, FileText, Search, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardContent, Input, Select, Table, Td, Th, Tr } from "@/components/ui/primitives";
import { ConfirmDialog, EmptyState, ErrorState, PageHeader, Pagination, TableSkeleton } from "@/components/shared";
import { api, download } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { cleanLine, fmtDate } from "@/lib/utils";

const FORMAT_TONE: Record<string, "primary" | "info" | "success" | "warning"> = { pdf: "primary", html: "info", json: "success", csv: "warning" };

export default function Reports() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [format, setFormat] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const d = useApi<any>("/reports", { page, size: 15 });
  const { can } = useAuth();
  const [del, setDel] = useState<any>(null);

  const items = useMemo(() => {
    const rows = [...(d.data?.items ?? [])];
    const needle = cleanLine(q).toLowerCase();
    return rows.filter((r: any) => (!needle || `${r.name} ${r.report_id}`.toLowerCase().includes(needle)) && (!format || r.format === format));
  }, [d.data, q, format]);

  async function get(r: any) {
    setBusy(r.id);
    try {
      await download(`/reports/${r.id}/download`);
      toast.success(`${r.format.toUpperCase()} download started`);
    } catch (x) {
      toast.error((x as Error).message || "Download failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHeader title="Reports" crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Reports" }]} description="Generated assessment reports, ready to download or share. Create new ones from a finished assessment." actions={<Button variant="outline" asChild><Link href="/assessments">Go to assessments</Link></Button>} />
      <Card>
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input placeholder="Search reports…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-8" aria-label="Search reports" />
            </div>
            <Select value={format} onChange={(e) => setFormat(e.target.value)} className="w-36" aria-label="Filter by format">
              <option value="">All formats</option>
              {["pdf", "html", "json", "csv"].map((f) => <option key={f} value={f}>{f.toUpperCase()}</option>)}
            </Select>
            {(q || format) && <Button variant="ghost" size="sm" onClick={() => { setQ(""); setFormat(""); }}>Clear filters</Button>}
            {d.data && <p className="ml-auto text-xs text-muted-foreground">{d.data.total} report{d.data.total === 1 ? "" : "s"}</p>}
          </div>

          {d.error ? (
            <ErrorState title="Could not load reports" error={d.error} action={<Button size="sm" variant="outline" onClick={d.reload}>Retry</Button>} />
          ) : d.loading && !d.data ? (
            <TableSkeleton />
          ) : !items.length ? (
            <EmptyState
              icon={FileText}
              title={q || format ? "No reports match these filters" : "No reports yet"}
              description={q || format ? "Try a different search term or format." : "Open a finished assessment and generate a PDF, HTML, JSON or CSV report."}
              action={(q || format) ? <Button variant="outline" size="sm" onClick={() => { setQ(""); setFormat(""); }}>Clear filters</Button> : <Button asChild variant="outline"><Link href="/assessments">Go to assessments</Link></Button>}
            />
          ) : (
            <>
              <Table>
                <thead><tr className="border-b"><Th>Report</Th><Th>Assessment</Th><Th>Format</Th><Th>Version</Th><Th>Size</Th><Th>Generated</Th><Th /></tr></thead>
                <tbody>
                  {items.map((r: any) => (
                    <Tr key={r.id}>
                      <Td><Link href={`/reports/${r.id}`} className="font-mono text-xs hover:text-primary">{r.report_id}</Link><p className="mt-0.5 max-w-[16rem] truncate text-xs text-muted-foreground">{r.name}</p></Td>
                      <Td><Link href={`/assessments/${r.assessment_id}`} className="max-w-[14rem] truncate hover:text-primary">{r.name}</Link></Td>
                      <Td><Badge variant={FORMAT_TONE[r.format] ?? "default"} className="uppercase">{r.format}</Badge></Td>
                      <Td>v{r.version}</Td>
                      <Td className="whitespace-nowrap text-muted-foreground">{(r.size / 1024).toFixed(0)} KB</Td>
                      <Td className="whitespace-nowrap text-muted-foreground">{fmtDate(r.created_at)}</Td>
                      <Td className="whitespace-nowrap text-right">
                        <Button size="sm" variant="outline" asChild><Link href={`/reports/${r.id}`}><FileText className="h-3.5 w-3.5" />View</Link></Button>
                        <Button size="sm" variant="outline" loading={busy === r.id} onClick={() => get(r)}><Download className="h-3.5 w-3.5" />Download</Button>
                        {can("report:write") && <Button size="icon" variant="ghost" onClick={() => setDel(r)} aria-label={`Delete ${r.report_id}`}><Trash2 className="h-3.5 w-3.5 text-danger" /></Button>}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
              <Pagination page={page} size={15} total={d.data.total} onPage={setPage} />
            </>
          )}
        </CardContent>
      </Card>
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Delete report?" description={`${del?.report_id} will be permanently deleted.`} destructive confirmLabel="Delete" onConfirm={async () => { await api(`/reports/${del.id}`, { method: "DELETE" }); toast.success("Report deleted"); d.reload(); }} />
    </>
  );
}
