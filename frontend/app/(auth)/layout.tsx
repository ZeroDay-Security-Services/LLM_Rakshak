import Link from "next/link";
import { FileCheck2, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";

const points = [
  {
    icon: Sparkles,
    title: "The full scanner, open source",
    body: "Every preset, attack module, AI analysis and report format on every workspace.",
  },
  {
    icon: ShieldCheck,
    title: "Safe, authorised testing",
    body: "Stored target authorisation, per-run request budgets and platform capacity controls.",
  },
  {
    icon: FileCheck2,
    title: "Evidence you can act on",
    body: "Prioritised findings, OWASP LLM mapping and remediation guidance in every report.",
  },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const year = new Date().getFullYear();
  return (
    <div className="min-h-[100svh] bg-background lg:grid lg:h-[100svh] lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] lg:overflow-hidden">
      <a href="#auth-main" className="skip-link">
        Skip to form
      </a>

      <aside className="relative hidden flex-col overflow-hidden border-r border-border/70 lg:flex">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -left-40 -top-48 h-[34rem] w-[34rem] rounded-full bg-primary/15 blur-3xl" />
          <div className="absolute -bottom-56 -right-40 h-[32rem] w-[32rem] rounded-full bg-cyan/10 blur-3xl" />
          <div className="absolute inset-0 bg-[linear-gradient(hsl(var(--border)/0.22)_1px,transparent_1px),linear-gradient(90deg,hsl(var(--border)/0.22)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_at_25%_35%,black_10%,transparent_72%)]" />
        </div>

        <div className="relative mx-auto flex h-full w-full max-w-[43rem] flex-col justify-between gap-6 p-8 xl:p-11">
          <Logo />

          <div className="max-w-[35rem] space-y-5 xl:space-y-7">
            <p className="eyebrow">Open-source AI security</p>
            <p className="text-[1.7rem] font-semibold leading-[1.15] tracking-[-0.03em] text-foreground xl:text-[2.5rem]">
              Know what your AI reveals <span className="text-gradient">before an attacker does.</span>
            </p>
            <p className="hidden max-w-[32rem] text-sm leading-relaxed text-muted-foreground xl:block xl:text-base">
              Bounded, evidence-led assessments for LLM applications — prompt injection, data leakage, tool misuse and more,
              with results your team can fix.
            </p>
            <ul className="space-y-3.5">
              {points.map(({ icon: Icon, title, body }) => (
                <li key={title} className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-secondary/70 text-primary">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-foreground">{title}</span>
                    <span className="hidden text-xs leading-relaxed text-muted-foreground xl:block">{body}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4 border-t border-border/70 pt-5">
            <p className="flex items-start gap-2.5 rounded-lg border border-warning/25 bg-warning/[0.06] px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
              Only assess systems you own or are explicitly authorised to test. Every run is scoped, budgeted and audit-logged.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-muted-foreground">
              <span>© {year} ZeroDay Security Services</span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Link href="/" className="transition-colors hover:text-foreground">Website</Link>
                <a href="mailto:zerodaysecurityservices@gmail.com" className="transition-colors hover:text-foreground">Contact</a>
                <a
                  href="https://github.com/ZeroDay-Security-Services/LLM_Rakshak"
                  target="_blank"
                  rel="noreferrer"
                  className="transition-colors hover:text-foreground"
                >
                  Source code
                </a>
              </span>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-h-[100svh] flex-col lg:min-h-0">
        <header className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:hidden">
          <Logo />
          <Link href="/" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
            Back to website
          </Link>
        </header>

        <main
          id="auth-main"
          className="flex flex-1 justify-center px-4 py-6 sm:px-6 sm:py-8 lg:overflow-y-auto lg:px-10 lg:py-5"
        >
          <div className="my-auto w-full max-w-[28.5rem]">{children}</div>
        </main>

        <footer className="border-t border-border/60 px-4 py-3.5 sm:px-6 lg:hidden">
          <div className="mx-auto flex w-full max-w-[28.5rem] flex-col items-center gap-1.5 text-center text-xs leading-relaxed text-muted-foreground sm:flex-row sm:justify-between sm:text-left">
            <p>
              Only test systems you are authorised to assess.{" "}
              <a href="mailto:zerodaysecurityservices@gmail.com" className="font-medium text-primary hover:underline">
                Contact support
              </a>
            </p>
            <span className="shrink-0">© {year} ZeroDay Security Services</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
