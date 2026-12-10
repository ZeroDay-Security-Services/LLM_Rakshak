"use client";
import Link from "next/link";
import { useMemo } from "react";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Circle,
  Cpu,
  FileText,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Target,
  TrendingUp,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Progress, Skeleton } from "@/components/ui/primitives";
import { EmptyState, ErrorState, PageHeader, ScoreRing, SeverityBadge, StatCard, StatusBadge } from "@/components/shared";
import { ScoreTrend, SeverityChart } from "@/components/charts";
import { QuickScan } from "@/components/quick-scan";
import { useApi } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { cn, scoreColor, SEV_COLOR, timeAgo } from "@/lib/utils";

const grade = (s: number | null | undefined) => (s == null ? "Not scored" : s >= 90 ? "Excellent" : s >= 75 ? "Good" : s >= 60 ? "Fair" : "At risk");
const ACTIVE = new Set(["queued", "running", "pausing", "cancelling"]);

export default function Dashboard() {
  const { can, me } = useAuth();
  const d = useApi<any>("/dashboard", undefined, { poll: 15000 });
  const list = useApi<any>("/assessments", { page: 1, size: 6 }, { poll: 10000 });
  const models = useApi<any>("/models", { size: 100 });
  const creds = useApi<any>("/credentials");

  const modelItems = models.data?.items ?? [];
  const recent = list.data?.items ?? [];
  const lastByModel = useMemo(() => {
    const map = new Map<string, any>();
    for (const a of recent) if (a.model_config_id && !map.has(a.model_config_id)) map.set(a.model_config_id, a);
    return map;
  }, [recent]);
  const authorizedCount = modelItems.filter((m: any) => m.authorized_at && String(m.authorization_statement ?? "").trim().length >= 20).length;
  const hasCredential = Object.keys(creds.data ?? {}).length > 0;

  if (d.loading && !d.data)
    return (
      <div className="space-y-5" aria-busy="true">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28" />)}</div>
        <Skeleton className="h-72" />
      </div>
    );

  if (d.error || !d.data) return <ErrorState title="Could not load the dashboard" error={d.error} action={<Button variant="outline" onClick={d.reload}>Try again</Button>} />;

  const t = d.data.totals;
  const score = t.posture_score as number | null;
  const open = t.vulnerabilities as number;
  const newAssessment = can("assessment:write") && (
    <Button asChild>
      <Link href="/assessments/new"><Plus className="h-4 w-4" />New assessment</Link>
    </Button>
  );
  const done = (ok: boolean) => ok ? <CheckCircle2 className="h-4 w-4 text-success" aria-label="Done" /> : <Circle className="h-4 w-4 text-muted-foreground" aria-label="Not done" />;

  return (
    <>
      <PageHeader
        title="Security overview"
        description={`Posture, scans and open findings for ${me?.organization.name ?? "your workspace"}. Every figure below is computed from stored assessment evidence.`}
        actions={<>{newAssessment}<Button variant="outline" asChild><Link href="/reports"><FileText className="h-4 w-4" />Reports</Link></Button></>}
      />

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <QuickScan
          models={modelItems}
          loading={models.loading}
          onChanged={models.reload}
          onStarted={() => { d.reload(); list.reload(); }}
        />

        <Card className="relative overflow-hidden">
          <div className="pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full bg-cyan/10 blur-3xl" aria-hidden />
          <CardContent className="relative flex h-full flex-col p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Security posture</p>
              <Badge variant="outline" className="font-normal">{d.data.charts.model_comparison.length} model{d.data.charts.model_comparison.length === 1 ? "" : "s"}</Badge>
            </div>
            <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
              <ScoreRing score={score} size={132} label={grade(score)} />
              <div className="min-w-0 flex-1 text-center sm:text-left">
                <p className="text-lg font-semibold tracking-tight">{grade(score)}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Latest completed score per model. Untested categories never count as secure.</p>
                <div className="mt-3 flex flex-wrap justify-center gap-1.5 sm:justify-start">
                  {[["critical", t.critical], ["high", t.high], ["medium", t.medium], ["low", t.low]].map(([sev, n]) => (
                    <span key={String(sev)} className="inline-flex items-center gap-1.5 rounded-md border bg-background/40 px-2 py-0.5 text-[11px] capitalize text-muted-foreground">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: SEV_COLOR[String(sev)] }} aria-hidden />
                      {sev} <span className="font-semibold tabular-nums text-foreground">{n}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
              <div className="rounded-lg border bg-background/35 p-3">
                <p className="text-[11px] text-muted-foreground">Open findings</p>
                <p className={cn("mt-0.5 text-xl font-semibold tabular-nums", open ? "text-warning" : "text-success")}>{open}</p>
              </div>
              <div className="rounded-lg border bg-background/35 p-3">
                <p className="text-[11px] text-muted-foreground">Completed</p>
                <p className="mt-0.5 text-xl font-semibold tabular-nums">{t.completed}<span className="ml-1 text-xs font-normal text-muted-foreground">/ {t.assessments}</span></p>
              </div>
            </div>
            <Button variant="outline" className="mt-3 w-full" asChild><Link href="/vulnerabilities">Review open findings <ArrowRight className="h-3.5 w-3.5" /></Link></Button>
          </CardContent>
        </Card>
      </div>

      {d.data.empty ? (
        <Card className="mt-5">
          <CardHeader>
            <CardTitle>Get to your first scan</CardTitle>
            <CardDescription>Three steps, using only your real configuration. The scanner never runs against an unauthorised target.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3">
            {[
              { done: hasCredential, title: "Add a provider key", body: "Encrypted at rest and never shown again.", href: "/settings?tab=api", cta: "Open API settings", icon: ShieldCheck },
              { done: modelItems.length > 0, title: "Add a target", body: "Provider, model ID and endpoint you own or may test.", href: "/models", cta: "Configure targets", icon: Cpu },
              { done: authorizedCount > 0, title: "Authorise and scan", body: "Save consent once, then run from this page in one click.", href: "#quick-scan", cta: "Go to scanner", icon: Target },
            ].map((s, i) => (
              <div key={s.title} className="flex flex-col rounded-xl border bg-background/40 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-xs font-semibold text-primary">{i + 1}</span>
                  {done(s.done)}
                </div>
                <p className="mt-3 text-sm font-semibold">{s.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{s.body}</p>
                <Link href={s.href} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">{s.cta} <ArrowRight className="h-3 w-3" /></Link>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatCard label="Open findings" value={open} hint="Excludes fixed and accepted risk" icon={ShieldAlert} tone={open ? "text-warning" : "text-success"} />
            <StatCard label="Critical" value={t.critical} hint={t.critical ? "Prioritise remediation" : "None open"} icon={ShieldAlert} tone={t.critical ? "text-danger" : "text-success"} />
            <StatCard label="High severity" value={t.high} hint={`${t.medium} medium · ${t.low} low`} icon={TrendingUp} tone={t.high ? "text-warning" : undefined} />
            <StatCard label="Running now" value={t.running} hint={t.running ? "Results update live" : `${t.completed} completed`} icon={Activity} tone={t.running ? "text-cyan" : undefined} />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <Card className="min-w-0 lg:col-span-2">
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>Recent scans</CardTitle>
                  <CardDescription>Newest assessments, including live runs.</CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild><Link href="/assessments">All assessments <ArrowRight className="h-3.5 w-3.5" /></Link></Button>
              </CardHeader>
              <CardContent className="pt-1">
                {list.error ? (
                  <ErrorState title="Could not load scans" error={list.error} action={<Button size="sm" variant="outline" onClick={list.reload}>Retry</Button>} />
                ) : list.loading && !list.data ? (
                  <div className="space-y-2 py-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
                ) : !recent.length ? (
                  <EmptyState icon={Target} title="No scans yet" description="Authorise a target above and run your first bounded assessment." action={can("assessment:write") ? <Button asChild size="sm"><Link href="#quick-scan">Run a scan</Link></Button> : undefined} />
                ) : (
                  <ul className="divide-y">
                    {recent.map((a: any) => {
                      const running = ACTIVE.has(a.status);
                      const total = a.progress?.total ?? 0;
                      const finished = a.progress?.done ?? 0;
                      return (
                        <li key={a.id}>
                          <Link href={`/assessments/${a.id}`} className="group flex flex-wrap items-center gap-3 py-3 first:pt-1 last:pb-1">
                            <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border", running ? "border-cyan/25 bg-cyan/10 text-cyan" : a.status === "failed" ? "border-danger/25 bg-danger/10 text-danger" : a.status === "completed" ? "border-success/25 bg-success/10 text-success" : "border-border bg-muted text-muted-foreground")}>
                              {running ? <Activity className="h-4 w-4 animate-pulse" aria-hidden /> : a.status === "completed" ? <ShieldCheck className="h-4 w-4" aria-hidden /> : <Target className="h-4 w-4" aria-hidden />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium group-hover:text-primary">{a.name}</p>
                              <p className="truncate text-xs text-muted-foreground">{a.provider}/{a.model_name} · {a.preset ?? "custom"} · {a.intensity} · {timeAgo(a.created_at)}</p>
                              {running && total > 0 && <div className="mt-1.5 max-w-52"><Progress value={Math.round((finished / total) * 100)} className="h-1" /></div>}
                            </div>
                            <div className="flex shrink-0 items-center gap-3">
                              <StatusBadge status={a.status} />
                              <div className="w-14 text-right">
                                <p className={cn("text-sm font-semibold tabular-nums", scoreColor(a.score?.overall))}>{a.score?.overall ?? "—"}</p>
                                <p className="text-[11px] text-muted-foreground">{a.score ? `${a.score.failed} findings` : total ? `${finished}/${total}` : "pending"}</p>
                              </div>
                              <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                            </div>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card className="min-w-0">
              <CardHeader className="flex-row items-start justify-between gap-2">
                <div>
                  <CardTitle>Open findings</CardTitle>
                  <CardDescription>Live triage backlog by severity.</CardDescription>
                </div>
                <Badge variant={open ? "warning" : "success"}>{open}</Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <SeverityChart data={d.data.charts.severity} />
                {d.data.recent.vulnerabilities.length > 0 ? (
                  <ul className="divide-y">
                    {d.data.recent.vulnerabilities.slice(0, 3).map((v: any) => (
                      <li key={v.id}>
                        <Link href={`/vulnerabilities/${v.id}`} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 hover:text-primary">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{v.title}</p>
                            <p className="truncate font-mono text-[11px] text-muted-foreground">{v.finding_id} · {timeAgo(v.detected_at)}</p>
                          </div>
                          <SeverityBadge severity={v.severity} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-lg border border-dashed px-3 py-5 text-center text-xs text-muted-foreground">No open findings. Run a scan to refresh this view.</p>
                )}
                <Button variant="outline" className="w-full" asChild><Link href="/vulnerabilities">View all findings</Link></Button>
              </CardContent>
            </Card>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <Card className="min-w-0 lg:col-span-2">
              <CardHeader>
                <CardTitle>Score trend</CardTitle>
                <CardDescription>Completed assessments, newest last. A score is shown only when coverage supports it.</CardDescription>
              </CardHeader>
              <CardContent><ScoreTrend data={d.data.charts.score_trend} /></CardContent>
            </Card>

            <Card className="min-w-0">
              <CardHeader className="flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>Targets</CardTitle>
                  <CardDescription>{authorizedCount} of {modelItems.length} authorised.</CardDescription>
                </div>
                <Target className="h-4 w-4 text-muted-foreground" aria-hidden />
              </CardHeader>
              <CardContent className="space-y-1">
                {!modelItems.length ? (
                  <p className="rounded-lg border border-dashed px-3 py-5 text-center text-xs text-muted-foreground">No targets configured.</p>
                ) : (
                  <ul className="divide-y">
                    {modelItems.slice(0, 4).map((m: any) => {
                      const ok = m.authorized_at && String(m.authorization_statement ?? "").trim().length >= 20;
                      const last = lastByModel.get(m.id);
                      return (
                        <li key={m.id} className="py-2.5 first:pt-0 last:pb-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">{m.name}</p>
                              <p className="truncate font-mono text-[11px] text-muted-foreground">{m.provider}/{m.model}</p>
                            </div>
                            <span className={cn("shrink-0 rounded-md border px-1.5 py-0.5 text-[11px] font-medium", ok ? "border-success/25 bg-success/10 text-success" : "border-warning/30 bg-warning/10 text-warning")}>{ok ? "Ready" : "Authorise"}</span>
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                            <span>{last ? `Last scan ${timeAgo(last.created_at)}` : "No scans yet"}</span>
                            {last ? <Link href={`/assessments/${last.id}`} className="font-medium text-primary hover:underline">Open</Link> : <Link href="/models" className="font-medium text-primary hover:underline">Set up</Link>}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <Button variant="outline" size="sm" className="mt-2 w-full" asChild><Link href="/models">Manage targets</Link></Button>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </>
  );
}
