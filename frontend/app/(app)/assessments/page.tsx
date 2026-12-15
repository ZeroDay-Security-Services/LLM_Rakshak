"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, PlayCircle, Search } from "lucide-react";
import { Button, Card, CardContent, Input, Select, Table, Td, Th, Tr } from "@/components/ui/primitives";
import { EmptyState, ErrorState, PageHeader, Pagination, StatusBadge, TableSkeleton } from "@/components/shared";
import { useApi, useDebounced } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { cleanLine, fmtDate, scoreColor } from "@/lib/utils";

export default function Assessments() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<"created_at" | "name" | "score">("created_at");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const dq = useDebounced(cleanLine(q));
  const router = useRouter();
  const { can } = useAuth();
  const d = useApi<any>("/assessments", { q: dq, status, page, size: 15 }, { poll: 5000 });

  const items = useMemo(() => {
    const rows = [...(d.data?.items ?? [])];
    const val = (a: any) => (sort === "score" ? a.score?.overall ?? -1 : sort === "name" ? String(a.name).toLowerCase() : new Date(a.created_at).getTime());
    rows.sort((a, b) => {
      const x = val(a);
      const y = val(b);
      return (x < y ? -1 : x > y ? 1 : 0) * (order === "asc" ? 1 : -1);
    });
    return rows;
  }, [d.data, sort, order]);

  const head = (key: typeof sort, label: string) => (
    <Th>
      <button
        type="button"
        className="inline-flex items-center gap-1 hover:text-foreground"
        onClick={() => {
          if (sort === key) setOrder(order === "asc" ? "desc" : "asc");
          else {
            setSort(key);
            setOrder(key === "name" ? "asc" : "desc");
          }
        }}
        aria-label={`Sort by ${label}`}
      >
        {label}
        {sort === key && (order === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
      </button>
    </Th>
  );

  return (
    <>
      <PageHeader
        title="Assessments"
        crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Assessments" }]}
        description="Configure, run and review security assessments. Results and scores come from stored evidence."
        actions={can("assessment:write") && <Button asChild><Link href="/assessments/new"><Plus className="h-4 w-4" />New assessment</Link></Button>}
      />
      <Card>
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input placeholder="Search by name…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className="pl-8" aria-label="Search assessments" />
            </div>
            <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-44" aria-label="Filter by status">
              <option value="">All statuses</option>
              {["draft", "queued", "running", "paused", "completed", "failed", "cancelled"].map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
            {(q || status) && <Button variant="ghost" size="sm" onClick={() => { setQ(""); setStatus(""); setPage(1); }}>Clear filters</Button>}
            {d.data && <p className="ml-auto text-xs text-muted-foreground">{d.data.total} assessment{d.data.total === 1 ? "" : "s"}</p>}
          </div>

          {d.error ? (
            <ErrorState title="Could not load assessments" error={d.error} action={<Button size="sm" variant="outline" onClick={d.reload}>Retry</Button>} />
          ) : d.loading && !d.data ? (
            <TableSkeleton />
          ) : !items.length ? (
            <EmptyState
              icon={PlayCircle}
              title={q || status ? "No assessments match these filters" : "No assessments yet"}
              description={q || status ? "Try a different search term or status." : "Create your first assessment to start testing a model."}
              action={can("assessment:write") && <Button asChild><Link href="/assessments/new">New assessment</Link></Button>}
            />
          ) : (
            <>
              <Table>
                <thead><tr className="border-b">{head("name", "Name")}<Th>Target</Th><Th>Status</Th>{head("score", "Score")}<Th>Findings</Th>{head("created_at", "Created")}<Th /></tr></thead>
                <tbody>
                  {items.map((a: any) => (
                    <Tr key={a.id} className="cursor-pointer" onClick={() => router.push(`/assessments/${a.id}`)}>
                      <Td className="max-w-[18rem]"><Link href={`/assessments/${a.id}`} className="block truncate font-medium hover:text-primary">{a.name}</Link><p className="text-xs text-muted-foreground">{a.preset ?? "custom"}{a.intensity ? ` · ${a.intensity}` : ""}</p></Td>
                      <Td className="max-w-[12rem] truncate text-muted-foreground">{a.provider}/{a.model_name}</Td>
                      <Td><StatusBadge status={a.status} /></Td>
                      <Td className={`tabular-nums font-semibold ${scoreColor(a.score?.overall)}`}>{a.score?.overall ?? "—"}{a.score?.provisional && <span className="ml-1 text-xs font-normal text-warning">prov.</span>}</Td>
                      <Td className="tabular-nums">{a.score ? a.score.failed : a.progress ? `${a.progress.done}/${a.progress.total}` : "—"}</Td>
                      <Td className="whitespace-nowrap text-muted-foreground">{fmtDate(a.created_at)}</Td>
                      <Td className="text-right"><Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); router.push(`/assessments/${a.id}`); }}>Open</Button></Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
              <Pagination page={page} size={15} total={d.data.total} onPage={setPage} />
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
