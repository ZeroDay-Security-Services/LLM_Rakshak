"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  Building2,
  CheckCheck,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  Cpu,
  FileText,
  Gauge,
  KeyRound,
  LayoutDashboard,
  Library,
  LogOut,
  Megaphone,
  Menu,
  PlayCircle,
  ScanLine,
  ScrollText,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { Button, Skeleton } from "@/components/ui/primitives";
import { SeverityBadge } from "@/components/shared";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { useDebounced } from "@/lib/hooks";
import { cn, timeAgo } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: any; perm?: string };
type NavGroup = { label: string; items: NavItem[] };

export const APP_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/assessments", label: "Assessments", icon: PlayCircle },
  { href: "/vulnerabilities", label: "Vulnerabilities", icon: ShieldAlert },
  { href: "/models", label: "Models", icon: Cpu },
  { href: "/attacks", label: "Attack library", icon: Library },
  { href: "/reports", label: "Reports", icon: FileText },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/organization", label: "Organization", icon: Building2 },
  { href: "/settings", label: "Settings", icon: Settings },
];
export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: Gauge },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/notifications", label: "Notifications", icon: Megaphone },
  { href: "/admin/assessments", label: "Assessments", icon: PlayCircle },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/health", label: "System health", icon: Activity },
  { href: "/admin/audit", label: "Audit logs", icon: ScrollText },
  { href: "/admin/config", label: "Configuration", icon: SlidersHorizontal },
];

const USER_GROUPS: NavGroup[] = [
  { label: "Workspace", items: APP_NAV.slice(0, 3) },
  { label: "Targets & tests", items: APP_NAV.slice(3, 5) },
  { label: "Results", items: APP_NAV.slice(5, 7) },
  { label: "Account", items: APP_NAV.slice(7) },
];
const ADMIN_GROUPS: NavGroup[] = [
  { label: "Platform", items: ADMIN_NAV.slice(0, 4) },
  { label: "Operations", items: ADMIN_NAV.slice(4) },
];

function GlobalSearch() {
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 250);
  const [res, setRes] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (dq.trim().length < 2) {
      setRes(null);
      return;
    }
    let live = true;
    Promise.allSettled([
      api("/assessments", { params: { q: dq, size: 4 } }),
      api("/vulnerabilities", { params: { q: dq, size: 4 } }),
      api("/attacks", { params: { q: dq, size: 4 } }),
    ]).then(([a, v, k]) => {
      if (live)
        setRes({
          a: a.status === "fulfilled" ? a.value.items : [],
          v: v.status === "fulfilled" ? v.value.items : [],
          k: k.status === "fulfilled" ? k.value.items : [],
        });
    });
    return () => {
      live = false;
    };
  }, [dq]);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    router.push(href);
  };
  const empty = res && !res.a.length && !res.v.length && !res.k.length;

  return (
    <div ref={ref} className="relative hidden w-full max-w-md md:block">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="Search assessments, findings, attacks…"
        aria-label="Global search"
        className="h-10 w-full rounded-xl border border-border/80 bg-card/65 pl-9 pr-3 text-sm shadow-sm placeholder:text-muted-foreground/75 transition-colors hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      {open && res && (
        <div className="absolute z-40 mt-2 max-h-96 w-full overflow-y-auto rounded-xl border bg-card p-1.5 shadow-lg">
          {empty && <p className="p-3 text-sm text-muted-foreground">No matches for “{q}”.</p>}
          {res.a.length > 0 && <Group title="Assessments">{res.a.map((x: any) => <Row key={x.id} onClick={() => go(`/assessments/${x.id}`)} title={x.name} sub={x.status} />)}</Group>}
          {res.v.length > 0 && <Group title="Findings">{res.v.map((x: any) => <Row key={x.id} onClick={() => go(`/vulnerabilities/${x.id}`)} title={x.title} sub={x.finding_id} right={<SeverityBadge severity={x.severity} />} />)}</Group>}
          {res.k.length > 0 && <Group title="Attacks">{res.k.map((x: any) => <Row key={x.attack_id} onClick={() => go(`/attacks/${x.attack_id}`)} title={x.name} sub={x.attack_id} />)}</Group>}
        </div>
      )}
    </div>
  );
}
const Group = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div>
    <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
    {children}
  </div>
);
const Row = ({ title, sub, right, onClick }: { title: string; sub?: string; right?: React.ReactNode; onClick: () => void }) => (
  <button onClick={onClick} className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left hover:bg-accent">
    <span className="min-w-0">
      <span className="block truncate text-sm">{title}</span>
      <span className="block truncate text-xs text-muted-foreground">{sub}</span>
    </span>
    {right}
  </button>
);

const notificationTone = (n: { level?: string; type?: string }) => {
  const level = n.level ?? (n.type?.includes("critical") ? "critical" : n.type === "assessment_failed" || n.type?.includes("high") ? "warning" : "info");
  if (level === "critical") return "bg-danger";
  if (level === "warning") return "bg-warning";
  if (level === "success") return "bg-success";
  return "bg-primary";
};

function NotificationBell() {
  const [n, setN] = useState(0);
  const [items, setItems] = useState<any[] | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  useEffect(() => {
    let on = true;
    const f = () => api("/notifications/unread-count").then((d) => on && setN(d.count)).catch(() => {});
    f();
    const t = setInterval(f, 30000);
    return () => {
      on = false;
      clearInterval(t);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    let on = true;
    setItems(null);
    api("/notifications", { params: { size: 6 } })
      .then((d) => on && setItems(d.items))
      .catch(() => on && setItems([]));
    return () => {
      on = false;
    };
  }, [open]);

  const markAll = async () => {
    if (!n) return;
    setBusy(true);
    try {
      await api("/notifications/read-all", { method: "POST" });
      setN(0);
      setItems((cur) => cur?.map((x) => ({ ...x, read: true })) ?? cur);
    } catch {
      // The next poll will retry the unread count.
    } finally {
      setBusy(false);
    }
  };

  const openNotification = async (item: any) => {
    if (!item.read) {
      try {
        await api(`/notifications/${item.id}/read`, { method: "POST" });
        setN((c) => Math.max(0, c - 1));
        setItems((cur) => cur?.map((x) => (x.id === item.id ? { ...x, read: true } : x)) ?? cur);
      } catch {
        // Navigation is still useful if marking read fails.
      }
    }
    setOpen(false);
    router.push(item.link || "/notifications");
  };

  return (
    <Dropdown.Root open={open} onOpenChange={setOpen}>
      <Dropdown.Trigger className="relative rounded-xl p-2.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring" aria-label={`Notifications${n ? `, ${n} unread` : ""}`}>
        <Bell className="h-5 w-5" />
        {n > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-medium text-white">{n > 9 ? "9+" : n}</span>}
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content align="end" sideOffset={8} className="z-50 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border bg-card p-0 shadow-lg">
          <div className="flex items-center justify-between gap-2 border-b px-3 py-2.5">
            <p className="text-sm font-semibold">Notifications</p>
            <Dropdown.Item
              disabled={busy || n === 0}
              onSelect={(e) => {
                e.preventDefault();
                markAll();
              }}
              className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground outline-none data-[disabled]:cursor-default data-[disabled]:opacity-50 data-[highlighted]:bg-accent data-[highlighted]:text-foreground"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden />
              Mark all read
            </Dropdown.Item>
          </div>

          {items === null ? (
            <div className="space-y-3 p-3">
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
              <Bell className="h-5 w-5 text-muted-foreground" aria-hidden />
              <p className="text-sm text-muted-foreground">You&apos;re all caught up.</p>
            </div>
          ) : (
            <ul className="max-h-80 overflow-y-auto p-1.5">
              {items.map((item) => (
                <li key={item.id}>
                  <Dropdown.Item
                    onSelect={() => openNotification(item)}
                    className="flex w-full cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2.5 text-left outline-none data-[highlighted]:bg-accent"
                  >
                    <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", notificationTone(item))} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate text-sm", !item.read && "font-semibold")}>{item.title}</span>
                      <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-muted-foreground">{item.body}</span>
                      <span className="mt-1 block text-[11px] text-muted-foreground">{timeAgo(item.created_at)}</span>
                    </span>
                    {!item.read && <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                  </Dropdown.Item>
                </li>
              ))}
            </ul>
          )}

          <Dropdown.Item
            onSelect={() => router.push("/notifications")}
            className="flex cursor-pointer items-center justify-between gap-2 border-t px-3 py-2.5 text-sm font-medium outline-none data-[highlighted]:bg-accent"
          >
            View all notifications
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Dropdown.Item>
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}

export function AppShell({ children, admin = false }: { children: React.ReactNode; admin?: boolean }) {
  const { me, loading, can, logout } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem("lg_sidebar") === "1");
    } catch {}
  }, []);
  useEffect(() => setMobile(false), [path]);
  useEffect(() => {
    const t = me?.user.preferences?.theme;
    document.documentElement.classList.toggle("light", t === "light");
    document.documentElement.classList.toggle("dark", t !== "light");
  }, [me]);

  useEffect(() => {
    if (!mobile) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobile(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [mobile]);

  if (loading || !me)
    return (
      <div className="app-shell flex min-h-screen">
        <Skeleton className="m-4 hidden h-[calc(100vh-2rem)] w-64 md:block" />
        <div className="flex-1 space-y-4 p-4 md:p-6">
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-40" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );

  if (admin && !can("admin:access"))
    return (
      <div className={cn("app-shell flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center", admin && "theme-admin")}>
        <ShieldAlert className="h-9 w-9 text-danger" />
        <div>
          <p className="text-lg font-semibold">Administrator access required</p>
          <p className="mt-1 text-sm text-muted-foreground">Your account does not have permission to view this area.</p>
        </div>
        <Button variant="outline" onClick={() => router.push("/dashboard")}>Back to dashboard</Button>
      </div>
    );

  const groups = admin ? ADMIN_GROUPS : USER_GROUPS;
  const toggle = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem("lg_sidebar", c ? "0" : "1");
      } catch {}
      return !c;
    });
  };
  const active = (h: string) => (h === "/admin" || h === "/dashboard" ? path === h : path.startsWith(h));

  const sidebar = (mobileView = false) => {
    const narrow = collapsed && !mobileView;
    return (
      <nav className="flex h-full flex-col" aria-label={mobileView ? "Mobile navigation" : "Main navigation"}>
        <div className={cn("flex h-16 shrink-0 items-center border-b px-5", narrow && "justify-center px-0")}>
          <Logo href={admin ? "/admin" : "/dashboard"} compact={narrow} />
          {mobileView && (
            <Button ref={closeRef} variant="ghost" size="icon" className="ml-auto" aria-label="Close navigation menu" onClick={() => setMobile(false)}>
              <X className="h-5 w-5" />
            </Button>
          )}
        </div>

        {!narrow && (
          <div className="px-3 pb-1 pt-3">
            <div className="rounded-xl border border-border/75 bg-background/45 p-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-xs font-semibold text-primary">
                  {me.organization.name.slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{me.organization.name}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{admin ? "Administration" : "Security workspace"}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-3 py-2">
          {groups.map((group, gi) => (
            <div key={group.label} className={cn(gi > 0 && "mt-4")}>
              {!narrow && <p className={cn("px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em]", admin ? "text-danger/75" : "text-muted-foreground/75")}>{group.label}</p>}
              <ul className="space-y-1">
                {group.items.map((n) => {
                  const isActive = active(n.href);
                  return (
                    <li key={n.href}>
                      <Link
                        href={n.href}
                        title={n.label}
                        aria-current={isActive ? "page" : undefined}
                        className={cn(
                          "group relative flex items-center gap-3 rounded-lg border border-transparent px-3 py-2.5 text-sm font-medium transition-all",
                          isActive
                            ? "border-primary/15 bg-primary/10 text-foreground shadow-[inset_0_1px_0_hsl(0_0%_100%/0.04)]"
                            : "text-muted-foreground hover:bg-accent/70 hover:text-foreground",
                          narrow && "justify-center px-0",
                        )}
                      >
                        {isActive && <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-primary" aria-hidden />}
                        <n.icon className={cn("h-4 w-4 shrink-0 transition-colors", isActive ? "text-primary" : "group-hover:text-foreground")} aria-hidden />
                        {!narrow && <span className="truncate">{n.label}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="shrink-0 space-y-1 border-t border-border/70 p-3">
          {can("admin:access") && (
            <Link
              href={admin ? "/dashboard" : "/admin"}
              className={cn(
                "flex items-center gap-3 rounded-lg border border-transparent px-3 py-2.5 text-sm font-medium transition-colors",
                admin ? "text-muted-foreground hover:bg-accent hover:text-foreground" : "text-danger/90 hover:border-danger/20 hover:bg-danger/10",
                narrow && "justify-center px-0",
              )}
              title={admin ? "User workspace" : "Administrator panel"}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />
              {!narrow && (admin ? "Exit to workspace" : "Administrator panel")}
            </Link>
          )}
          {!mobileView && (
            <button onClick={toggle} className="hidden w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground md:flex" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
              {collapsed ? <ChevronsRight className="mx-auto h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" />Collapse</>}
            </button>
          )}
        </div>
      </nav>
    );
  };

  return (
    <div className={cn("app-shell", admin && "theme-admin")}>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <aside className={cn("sidebar-surface fixed inset-y-0 left-0 z-30 hidden border-r transition-[width] duration-150 md:block", collapsed ? "w-[4.5rem]" : "w-[16.5rem]")}>{sidebar()}</aside>

      {mobile && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="absolute inset-0 bg-black/75 animate-fade-in" onClick={() => setMobile(false)} />
          <aside id="app-navigation" className="sidebar-surface absolute inset-y-0 left-0 w-[min(18rem,88vw)] border-r shadow-lg animate-slide-in">{sidebar(true)}</aside>
        </div>
      )}

      <div className={cn("transition-[padding] duration-150", collapsed ? "md:pl-[4.5rem]" : "md:pl-[16.5rem]")}>
        <header className={cn("sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/70 px-4 backdrop-blur-xl md:px-6", admin ? "border-danger/20" : "border-border/70")}>
          <Button ref={triggerRef} variant="ghost" size="icon" className="md:hidden" onClick={() => setMobile(true)} aria-label="Open navigation menu" aria-expanded={mobile} aria-controls="app-navigation">
            <Menu className="h-5 w-5" />
          </Button>
          <div className="md:hidden"><Logo href={admin ? "/admin" : "/dashboard"} compact /></div>
          <GlobalSearch />
          <div className="flex-1" />
          {admin ? (
            <span className="hidden items-center gap-1.5 rounded-full border border-danger/30 bg-danger/10 px-2.5 py-1 text-xs font-semibold text-danger sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
              Administrator
            </span>
          ) : can("assessment:write") ? (
            <Button asChild size="sm" className="hidden sm:inline-flex">
              <Link href="/dashboard#quick-scan"><ScanLine className="h-4 w-4" />Run a scan</Link>
            </Button>
          ) : null}
          <NotificationBell />
          <Dropdown.Root>
            <Dropdown.Trigger className="flex items-center gap-2 rounded-xl p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring" aria-label="Account menu">
              <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-primary/25 bg-primary/15 text-xs font-semibold text-primary">
                {me.user.has_avatar ? <img src="/api/profile/avatar" alt="" className="h-full w-full object-cover" /> : me.user.name.slice(0, 1).toUpperCase()}
              </span>
              <ChevronDown className="hidden h-4 w-4 sm:block" aria-hidden />
            </Dropdown.Trigger>
            <Dropdown.Portal>
              <Dropdown.Content align="end" sideOffset={8} className="z-50 w-60 rounded-xl border bg-card p-1.5 shadow-lg">
                <div className="px-2.5 py-2">
                  <p className="truncate text-sm font-semibold">{me.user.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{me.user.email}</p>
                  <p className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">{me.user.role.replace("_", " ")} · {me.organization.name}</p>
                </div>
                <Dropdown.Separator className="my-1 h-px bg-border" />
                <Dropdown.Item onSelect={() => router.push("/settings")} className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-accent">
                  <Settings className="h-4 w-4" />Settings
                </Dropdown.Item>
                <Dropdown.Item onSelect={() => router.push("/settings?tab=api")} className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-accent">
                  <KeyRound className="h-4 w-4" />API keys
                </Dropdown.Item>
                <Dropdown.Separator className="my-1 h-px bg-border" />
                <Dropdown.Item onSelect={logout} className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm text-danger outline-none data-[highlighted]:bg-accent">
                  <LogOut className="h-4 w-4" />Sign out
                </Dropdown.Item>
              </Dropdown.Content>
            </Dropdown.Portal>
          </Dropdown.Root>
        </header>
        <main id="main-content" className="mx-auto w-full max-w-[1600px] p-4 md:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
