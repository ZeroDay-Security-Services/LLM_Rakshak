"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bell,
  CheckCircle2,
  FileText,
  Gauge,
  Plus,
  PlayCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Select, Skeleton, Table, Td, Th, Tr } from "@/components/ui/primitives";
import { EmptyState, ErrorState, PageHeader, Pagination, ScoreRing, SeverityBadge, StatCard, StatusBadge, TableSkeleton } from "@/components/shared";
import { HistoryChart, ScoreTrend, SeverityChart } from "@/components/charts";
import { useApi, useDebounced } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { fmtDate, scoreColor, timeAgo } from "@/lib/utils";

const grade = (s: number | null | undefined) => (s == null ? "Not scored" : s >= 90 ? "Excellent" : s >= 75 ? "Good" : s >= 60 ? "Fair" : "At risk");

export default function Dashboard() {
  const { can, me } = useAuth();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<"created_at" | "name" | "score">("created_at");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const dq = useDebounced(q, 300);
  const d = useApi<any>("/dashboard", undefined, { poll: 15000 });
  const list = useApi<any>("/assessments", { q: dq, status, page, size: 8 }, { poll: 10000 });

  const items = useMemo(() => {
    const rows = [...(list.data?.items ?? [])];
    const val = (a: any) => (sort === "score" ? a.score?.overall ?? -1 : sort === "name" ? String(a.name).toLowerCase() : new Date(a.created_at).getTime());
    rows.sort((a, b) => {
      const x = val(a);
      const y = val(b);
      return (x < y ? -1 : x > y ? 1 : 0) * (order === "asc" ? 1 : -1);
    });
    return rows;
  }, [list.data, sort, order]);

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

  if (d.loading && !d.data)
    return (
      <div className="space-y-5" aria-busy="true">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 lg:grid-cols-[1.15fr_2fr]">
          <Skeleton className="h-56" />
          <div className="grid grid-cols-2 gap-3">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
        </div>
        <Skeleton className="h-72" />
      </div>
    );

  if (d.error || !d.data) return <ErrorState title="Could not load the dashboard" error={d.error} action={<Button variant="outline" onClick={d.reload}>Try again</Button>} />;

  const t = d.data.totals;
  const newAssessment = can("assessment:write") && (
    <Button asChild>
      <Link href="/assessments/new"><Plus className="h-4 w-4" />New assessment</Link>
    </Button>
  );

  if (d.data.empty)
    return (
      <>
        <PageHeader title={`Welcome, ${me?.user.name.split(" ")[0] ?? "there"}`} description="Connect a model and run your first authorised assessment. Every number on this page is computed from your real results." actions={newAssessment} />
        <Card className="overflow-hidden">
          <CardContent className="p-8 md:p-12">
            <div className="mx-auto max-w-xl text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border bg-primary/10">
                <ShieldCheck className="h-6 w-6 text-primary" aria-hidden />
              </div>
              <h2 className="mt-4 text-xl font-semibold tracking-tight">No assessments yet</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Assessments test an authorised LLM endpoint against 84 original attack modules, then store the evidence and score the result.</p>
            </div>
            <ol className="mx-auto mt-8 grid max-w-3xl gap-3 sm:grid-cols-3">
              {[
                { n: 1, title: "Add a provider key", body: "Settings → API configuration.", href: "/settings?tab=api" },
                { n: 2, title: "Add your model", body: "Provider, model ID and endpoint.", href: "/models" },
                { n: 3, title: "Run the assessment", body: "Choose scope, confirm authorisation.", href: "/assessments/new" },
              ].map((s) => (
                <li key={s.n} className="rounded-xl border bg-background p-5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{s.n}</span>
                  <p className="mt-3 text-sm font-semibold">{s.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{s.body}</p>
                  <Link href={s.href} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">Open <ArrowRight className="h-3 w-3" /></Link>
                </li>
              ))}
            </ol>
            <div className="mt-8 flex flex-wrap justify-center gap-2">
              <Button asChild><Link href="/settings?tab=api"><Plus className="h-4 w-4" />Add API key</Link></Button>
              <Button variant="outline" asChild><Link href="/models">Add a model</Link></Button>
            </div>
          </CardContent>
        </Card>
      </>
    );

  const score = t.posture_score as number | null;
  const open = t.vulnerabilities as number;
  const failedRecent = items.reduce((n, a: any) => n + (a.score?.failed ?? 0), 0);

  return (
    <>
      <PageHeader title="Dashboard" description="Your AI security posture, assessment history and open findings — all from real assessment data." actions={<>{newAssessment}<Button variant="outline" asChild><Link href="/reports"><FileText className="h-4 w-4" />Reports</Link></Button></>} />

      {/* Posture + headline metrics */}
      <div className="grid gap-4 lg:grid-cols-[1.1fr_2fr]">
        <Card className="relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-cyan to-success" aria-hidden />
          <CardContent className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Gauge className="h-3.5 w-3.5" aria-hidden />Security posture
            </div>
            <ScoreRing score={score} size={148} label={grade(score)} />
            <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">Latest completed score per model. A score is only shown when enough tests ran to support it.</p>
            <Button variant="outline" size="sm" asChild><Link href="/assessments">View assessments</Link></Button>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
          <StatCard label="Assessments" value={t.assessments} hint={`${t.completed} completed`} icon={PlayCircle} />
          <StatCard label="Running now" value={t.running} hint={t.running ? "Live results updating" : "Nothing queued"} icon={Activity} tone={t.running ? "text-primary" : undefined} />
          <StatCard label="Open findings" value={open} hint="Excludes fixed and accepted risk" icon={ShieldAlert} tone={open ? "text-warning" : "text-success"} />
          <StatCard label="Critical" value={t.critical} hint={t.critical ? "Prioritise remediation" : "None open"} icon={ShieldAlert} tone={t.critical ? "text-sev-critical" : undefined} />
          <StatCard label="High" value={t.high} hint={`${t.medium} medium · ${t.low} low`} icon={TrendingUp} tone={t.high ? "text-sev-high" : undefined} />
          <StatCard label="Recent failed tests" value={failedRecent} hint="Across the assessments below" icon={CheckCircle2} />
        </div>
      </div>

      {/* Assessments table */}
      <Card className="mt-5">
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Assessments</CardTitle>
            <CardDescription>Search, filter and sort your runs. Click a row to open the evidence.</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                value={q}
                onChange={(e) => { setQ(e.target.value); setPage(1); }}
                placeholder="Search assessments…"
                aria-label="Search assessments"
                className="w-full pl-8 sm:w-60"
              />
            </div>
            <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-40" aria-label="Filter by status">
              <option value="">All statuses</option>
              {["draft", "queued", "running", "paused", "completed", "failed", "cancelled"].map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </div>
        </CardHeader>
        <CardContent className="px-0 pb-0 sm:px-0">
          {list.loading && !list.data ? <TableSkeleton rows={5} /> : list.error ? <div className="px-5"><ErrorState title="Could not load assessments" error={list.error} action={<Button size="sm" variant="outline" onClick={list.reload}>Retry</Button>} /></div> : !items.length ? (
            <div className="px-4 pb-4">
              <EmptyState icon={PlayCircle} title={q || status ? "No assessments match these filters" : "No assessments yet"} description={q || status ? "Adjust the search or status filter." : "Create your first assessment to start collecting evidence."} action={(q || status) ? <Button variant="outline" size="sm" onClick={() => { setQ(""); setStatus(""); setPage(1); }}>Clear filters</Button> : newAssessment} />
            </div>
          ) : (
            <>
              <Table>
                <thead><tr className="border-b">{head("name", "Assessment")}<Th>Target</Th><Th>Status</Th>{head("score", "Score")}<Th>Findings</Th>{head("created_at", "Created")}<Th /></tr></thead>
                <tbody>
                  {items.map((a: any) => (
                    <Tr key={a.id} className="cursor-pointer" onClick={() => router.push(`/assessments/${a.id}`)}>
                      <Td className="max-w-[18rem]"><Link href={`/assessments/${a.id}`} className="block truncate font-medium hover:text-primary">{a.name}</Link><p className="text-xs text-muted-foreground">{[a.preset, a.intensity].filter(Boolean).join(" · ") || "custom scope"}</p></Td>
                      <Td className="max-w-[12rem] truncate text-muted-foreground">{a.provider}/{a.model_name}</Td>
                      <Td><StatusBadge status={a.status} /></Td>
                      <Td className={`tabular-nums font-semibold ${scoreColor(a.score?.overall)}`}>{a.score?.overall ?? "—"}{a.score?.provisional && <span className="ml-1 text-[10px] font-normal text-warning">prov.</span>}</Td>
                      <Td className="tabular-nums">{a.score ? a.score.failed : a.progress ? `${a.progress.done}/${a.progress.total}` : "—"}</Td>
                      <Td className="whitespace-nowrap text-muted-foreground">{fmtDate(a.created_at)}</Td>
                      <Td className="text-right"><ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" aria-hidden /></Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
              <div className="px-4 pb-4"><Pagination page={page} size={8} total={list.data.total} onPage={setPage} /></div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Charts */}
      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Score trend</CardTitle><CardDescription>Completed assessments, newest last</CardDescription></CardHeader>
          <CardContent><ScoreTrend data={d.data.charts.score_trend} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Open findings by severity</CardTitle><CardDescription>{open} open across all models</CardDescription></CardHeader>
          <CardContent><SeverityChart data={d.data.charts.severity} /></CardContent>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>Assessment activity</CardTitle><CardDescription>Created, completed and failed over the last 30 days</CardDescription></CardHeader>
          <CardContent><HistoryChart data={d.data.charts.assessment_history} /></CardContent>
        </Card>
      </div>

      {/* Recent findings + activity */}
      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between gap-3">
            <div><CardTitle>Recently discovered findings</CardTitle><CardDescription>Newest evidence-backed weaknesses</CardDescription></div>
            <Button variant="ghost" size="sm" asChild><Link href="/vulnerabilities">View all <ArrowRight className="h-3.5 w-3.5" /></Link></Button>
          </CardHeader>
          <CardContent>
            {d.data.recent.vulnerabilities.length === 0 ? (
              <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">No findings recorded yet.</p>
            ) : (
              <ul className="divide-y">
                {d.data.recent.vulnerabilities.map((v: any) => (
                  <li key={v.id}>
                    <Link href={`/vulnerabilities/${v.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0 hover:text-primary">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{v.title}</p>
                        <p className="font-mono text-xs text-muted-foreground">{v.finding_id} · {v.model} · {timeAgo(v.detected_at)}</p>
                      </div>
                      <SeverityBadge severity={v.severity} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <div><CardTitle>Notifications</CardTitle><CardDescription>Latest account alerts</CardDescription></div>
              <Bell className="h-4 w-4 text-muted-foreground" aria-hidden />
            </CardHeader>
            <CardContent>
              {d.data.recent.notifications.length === 0 ? <p className="text-sm text-muted-foreground">Nothing new.</p> : (
                <ul className="space-y-2.5">
                  {d.data.recent.notifications.slice(0, 4).map((n: any) => (
                    <li key={n.id}>
                      <Link href={n.link ?? "/notifications"} className="block rounded-md px-2 py-1.5 hover:bg-accent">
                        <p className={n.read ? "text-xs text-muted-foreground" : "text-sm font-medium"}>{n.title}</p>
                        <p className="text-xs text-muted-foreground">{timeAgo(n.created_at)}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Recent reports</CardTitle><CardDescription>Exports ready to download</CardDescription></CardHeader>
            <CardContent>
              {d.data.recent.reports.length === 0 ? <p className="text-sm text-muted-foreground">No reports generated yet.</p> : (
                <ul className="divide-y">
                  {d.data.recent.reports.map((r: any) => (
                    <li key={r.id}><Link href="/reports" className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0 text-sm hover:text-primary"><span className="truncate">{r.name}</span><span className="shrink-0 text-xs uppercase text-muted-foreground">{r.format} v{r.version}</span></Link></li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
