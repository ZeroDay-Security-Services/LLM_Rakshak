"use client";
import Link from "next/link";
import { AlertOctagon, AlertTriangle, ChevronLeft, ChevronRight, ChevronRight as Sep, Circle, Inbox, Info, RotateCw, ShieldAlert } from "lucide-react";
import { Button, Card, Dialog, DialogContent, DialogClose, Skeleton } from "@/components/ui/primitives";
import { cn, SEV_COLOR } from "@/lib/utils";
import { useState } from "react";
import type { ApiError } from "@/lib/api";

export function PageHeader({ title, description, crumbs = [], actions }: { title: string; description?: string; crumbs?: { label: string; href?: string }[]; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 space-y-2 md:mb-8">
      {crumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-muted-foreground">
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <Sep className="h-3 w-3" />}
              {c.href ? (
                <Link href={c.href} className="transition-colors hover:text-foreground">
                  {c.label}
                </Link>
              ) : (
                <span aria-current="page" className="text-foreground">
                  {c.label}
                </span>
              )}
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
          {description && <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted-foreground md:text-base">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action }: { icon?: any; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed bg-card/40 px-6 py-16 text-center">
      <div className="rounded-full border bg-accent p-3">
        <Icon className="h-6 w-6 text-muted-foreground" />
      </div>
      <div className="space-y-1.5">
        <p className="text-base font-semibold">{title}</p>
        {description && <p className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", error, action }: { title?: string; error?: { message: string } | null; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-danger/30 bg-danger/5 px-6 py-16 text-center">
      <div className="rounded-full border border-danger/30 bg-danger/10 p-3">
        <ShieldAlert className="h-6 w-6 text-danger" />
      </div>
      <div className="space-y-1.5">
        <p className="text-base font-semibold">{title}</p>
        {error?.message && <p className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground">{error.message}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({ label, value, hint, icon: Icon, tone, className }: { label: string; value: React.ReactNode; hint?: string; icon?: any; tone?: string; className?: string }) {
  const tile = tone?.includes("danger") ? "border-danger/25 bg-danger/10 text-danger"
    : tone?.includes("warning") ? "border-warning/25 bg-warning/10 text-warning"
      : tone?.includes("success") ? "border-success/25 bg-success/10 text-success"
        : tone?.includes("cyan") ? "border-cyan/25 bg-cyan/10 text-cyan"
          : "border-primary/20 bg-primary/10 text-primary";
  return (
    <Card className={cn("relative overflow-hidden p-5 transition-colors hover:border-border", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-[13px] font-medium text-muted-foreground">{label}</p>
          <p className={cn("mt-2 break-words text-3xl font-semibold leading-tight tabular-nums tracking-tight", tone)}>{value}</p>
        </div>
        {Icon && <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border", tile)}><Icon className="h-4 w-4" aria-hidden /></span>}
      </div>
      {hint && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </Card>
  );
}

const SEV_ICON: Record<string, any> = { critical: AlertOctagon, high: AlertTriangle, medium: ShieldAlert, low: Circle, info: Info };
export function SeverityBadge({ severity }: { severity: string }) {
  const color = SEV_COLOR[severity] ?? "#64748b";
  const Icon = SEV_ICON[severity] ?? Info;
  const label = severity === "info" ? "informational" : severity;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium capitalize" style={{ borderColor: color + "55", color, background: color + "14" }}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span className="sr-only">Severity:</span>{label}
    </span>
  );
}

const STATUS_TONE: Record<string, string> = {
  completed: "text-success border-success/30 bg-success/10",
  passed: "text-success border-success/30 bg-success/10",
  closed: "text-success border-success/30 bg-success/10",
  retested: "text-success border-success/30 bg-success/10",
  fixed: "text-success border-success/30 bg-success/10",
  running: "text-primary border-primary/30 bg-primary/10",
  queued: "text-cyan border-cyan/30 bg-cyan/10",
  in_progress: "text-primary border-primary/30 bg-primary/10",
  pausing: "text-warning border-warning/30 bg-warning/10",
  cancelling: "text-warning border-warning/30 bg-warning/10",
  failed: "text-danger border-danger/30 bg-danger/10",
  error: "text-danger border-danger/30 bg-danger/10",
  cancelled: "text-muted-foreground border-border bg-muted",
  paused: "text-warning border-warning/30 bg-warning/10",
  inconclusive: "text-warning border-warning/30 bg-warning/10",
  needs_review: "text-warning border-warning/30 bg-warning/10",
  new: "text-cyan border-cyan/30 bg-cyan/10",
  confirmed: "text-danger border-danger/30 bg-danger/10",
};
export function StatusBadge({ status }: { status: string }) {
  const label = status === "skipped" ? "not tested" : status.replace(/_/g, " ");
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium capitalize", STATUS_TONE[status] ?? "text-muted-foreground border-border bg-muted")}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" aria-hidden />
      {label}
    </span>
  );
}

export function Pagination({ page, size, total, onPage }: { page: number; size: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-xs text-muted-foreground">
      <span>{total === 0 ? "No results" : `${(page - 1) * size + 1}–${Math.min(page * size, total)} of ${total}`}</span>
      <div className="flex items-center gap-1.5">
        <Button variant="outline" size="icon" className="h-8 w-8" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="px-2 tabular-nums">Page {page} / {pages}</span>
        <Button variant="outline" size="icon" className="h-8 w-8" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = "Confirm", destructive, onConfirm }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description: string; confirmLabel?: string; destructive?: boolean; onConfirm: () => Promise<void> | void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} description={description}>
        <div className="flex justify-end gap-2">
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            variant={destructive ? "destructive" : "default"}
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
                onOpenChange(false);
              } finally {
                setBusy(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ScoreRing({ score, size = 132, label }: { score: number | null | undefined; size?: number; label?: string }) {
  const r = size / 2 - 9;
  const c = 2 * Math.PI * r;
  const v = score ?? 0;
  const color = score == null ? "hsl(var(--muted-foreground))" : score >= 90 ? "hsl(var(--success))" : score >= 75 ? "hsl(var(--cyan))" : score >= 60 ? "hsl(var(--warning))" : "hsl(var(--danger))";
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }} role="img" aria-label={`Security score ${score ?? "not assessed"}`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(var(--secondary))" strokeWidth="9" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * v) / 100} style={{ transition: "stroke-dashoffset .8s" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
        <div className="text-3xl font-semibold leading-none tabular-nums" style={{ color }}>{score ?? "—"}</div>
        {label && <div className="mt-1 max-w-full truncate text-[10px] font-medium uppercase leading-tight tracking-wide text-muted-foreground">{label}</div>}
      </div>
    </div>
  );
}

export function ErrorNote({ error, onRetry }: { error: (Error & Partial<ApiError>) | { message: string } | null; onRetry?: () => void }) {
  if (!error) return null;
  const api = error as Partial<ApiError>;
  const fields = api.errors ?? [];
  const canRetry = onRetry && (api.kind === "network" || api.kind === "timeout" || api.kind === "unavailable" || (api.status ?? 0) >= 500);
  return (
    <div role="alert" aria-live="polite" className="rounded-lg border border-danger/35 bg-danger/10 px-3.5 py-3 text-sm text-danger">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-medium leading-relaxed">{error.message}</p>
          {fields.length > 0 && (
            <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs text-danger/90">
              {fields.map((f, i) => (
                <li key={`${f.field}-${i}`}>
                  <span className="font-medium capitalize">{f.field.replace(/_/g, " ")}</span>: {f.message}
                </li>
              ))}
            </ul>
          )}
          {(api.requestId || api.retryAfter) && (
            <p className="mt-1.5 text-xs text-danger/80">
              {api.retryAfter ? `Retry after ${api.retryAfter}s. ` : ""}
              {api.requestId ? `Request ID: ${api.requestId}` : ""}
            </p>
          )}
          {canRetry && (
            <button type="button" onClick={onRetry} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-2 hover:no-underline">
              <RotateCw className="h-3 w-3" /> Try again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-4">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-10" />
      ))}
    </div>
  );
}

export function CardSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn("h-36 w-full", className)} />;
}
