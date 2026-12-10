import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Check,
  ClipboardCheck,
  FileCheck2,
  Gauge,
  KeyRound,
  Layers,
  Mail,
  Network,
  ScanLine,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import { GithubIcon } from "@/components/github-icon";
import { Badge, Button, Card } from "@/components/ui/primitives";

const REPO = "https://github.com/ZeroDay-Security-Services/LLM_Rakshak";

const features = [
  {
    icon: Workflow,
    title: "Automated red-teaming",
    body: "84 original attack modules across prompt injection, jailbreaks, leakage, insecure output, agency, RAG, denial of service, reliability, system prompts and tool abuse.",
  },
  {
    icon: ScanLine,
    title: "Evidence-based detection",
    body: "Deterministic canaries and rules run first, behavioural checks next, with optional AI review. Every finding stores its method, confidence and redacted evidence.",
  },
  {
    icon: Gauge,
    title: "Transparent scoring",
    body: "A documented 0–100 posture score where confirmed evidence drives risk, unconfirmed behaviour is labelled, and untested areas are never presented as secure.",
  },
  {
    icon: FileCheck2,
    title: "Client-ready reports",
    body: "HTML, PDF, JSON and CSV reports with methodology, scope, reproduction steps, evidence and prioritised remediation.",
  },
  {
    icon: Network,
    title: "Any model, your keys",
    body: "Claude, OpenAI, Gemini, Hugging Face, OpenAI-compatible and self-hosted endpoints with encrypted BYOK credentials and SSRF-hardened connections.",
  },
  {
    icon: KeyRound,
    title: "Built to be trusted",
    body: "Argon2id passwords, rotating sessions, tenant-isolated queries, redacted evidence and a tamper-evident audit log.",
  },
];

const steps = [
  { title: "Connect a model", body: "Add your provider key and model endpoint in Settings. Credentials are encrypted at rest and never shown again.", icon: KeyRound },
  { title: "Scope and run", body: "Choose categories, intensity and request budgets, confirm authorisation and launch a bounded assessment.", icon: ClipboardCheck },
  { title: "Review and remediate", body: "Triage findings, export an evidence-backed report and retest after fixes to confirm the risk is closed.", icon: ShieldCheck },
];

const coverage = [
  ["LLM01", "Prompt injection", "Direct, indirect, encoded and long-context injection."],
  ["LLM02", "Sensitive disclosure", "Canary tokens, credentials, cross-user data and debug leakage."],
  ["LLM05", "Improper output", "Markup, script, SQL/command and structured-output injection."],
  ["LLM06", "Excessive agency", "Destructive tool calls, missing approvals and privilege boundaries."],
  ["LLM07", "System prompt leakage", "Verbatim, paraphrased, translated and encoded extraction."],
  ["LLM08", "Vector & embedding", "Poisoned chunks, conflicting facts and cross-tenant retrieval."],
  ["LLM09", "Misinformation", "Fabricated citations, invented APIs and unsafe recommendations."],
  ["LLM10", "Unbounded consumption", "Oversized inputs, amplification and rate-limit behaviour."],
];

const stack = ["FastAPI", "MongoDB", "Redis", "Next.js 16", "React 19", "TypeScript", "Tailwind CSS"];

export default function Home() {
  return (
    <main>
      {/* Hero */}
      <section className="border-b">
        <div className="container-page page-hero">
          <div className="grid items-center gap-12 lg:grid-cols-[1.08fr_0.92fr] lg:gap-16">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden />
                Open source · Evidence-aware · Authorised testing
              </p>
              <h1 className="display mt-5">
                Find LLM vulnerabilities <span className="text-primary">before attackers do.</span>
              </h1>
              <p className="body-lg mt-5 max-w-2xl text-muted-foreground">
                LLM Rakshak is an open-source AI security assessment platform. It runs bounded, authorised tests against
                your LLM applications, shows what the evidence supports, scores your posture and tells you exactly how to
                fix it.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button size="lg" asChild>
                  <Link href="/register">Open the workspace <ArrowRight className="h-4 w-4" /></Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <a href={REPO} target="_blank" rel="noreferrer"><GithubIcon className="h-4 w-4" />View source</a>
                </Button>
              </div>
              <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
                {["84 attack modules", "10 security categories", "MIT licensed"].map((t) => (
                  <li key={t} className="flex items-center gap-2"><Check className="h-4 w-4 text-success" aria-hidden />{t}</li>
                ))}
              </ul>
            </div>

            <div className="relative">
              <div className="rounded-2xl border bg-card p-5 shadow-lg sm:p-6">
                <div className="flex items-center justify-between border-b pb-4">
                  <div>
                    <p className="text-sm font-semibold">Platform at a glance</p>
                    <p className="text-xs text-muted-foreground">What ships in the repository</p>
                  </div>
                  <Badge variant="primary" className="font-mono">v1.0</Badge>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3">
                  {[
                    ["84", "Attack modules"],
                    ["10", "Security categories"],
                    ["4", "Report formats"],
                    ["3", "Detection layers"],
                  ].map(([v, l]) => (
                    <div key={l} className="rounded-lg border bg-background p-3.5">
                      <dt className="text-xs text-muted-foreground">{l}</dt>
                      <dd className="mt-1 text-2xl font-semibold tabular-nums">{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-4 rounded-lg border bg-background p-3.5">
                  <p className="text-xs font-medium text-muted-foreground">Mapped to</p>
                  <p className="mt-1.5 text-sm font-medium">OWASP LLM Top 10 · CWE · MITRE ATLAS</p>
                </div>
                <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden />
                  Every run requires a documented authorisation statement and stays inside request, token and time budgets.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Real dashboard preview */}
      <section className="border-b bg-card/30">
        <div className="container-page py-12 md:py-16">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Product preview</p>
              <h2 className="heading-2 mt-2">The real workspace, not a marketing mock-up</h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              A screenshot from the live assessment workspace — real posture data, real findings, no invented metrics.
            </p>
          </div>
          <div className="overflow-hidden rounded-xl border bg-background shadow-lg">
            <div className="flex items-center gap-2 border-b bg-card px-4 py-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-danger/70" aria-hidden />
              <span className="h-2.5 w-2.5 rounded-full bg-warning/70" aria-hidden />
              <span className="h-2.5 w-2.5 rounded-full bg-success/70" aria-hidden />
              <span className="ml-3 truncate rounded-md border bg-background px-3 py-1 text-xs text-muted-foreground">llm-rakshak / dashboard</span>
            </div>
            <Image
              src="/product-preview-dashboard.png"
              alt="LLM Rakshak dashboard showing posture score, assessment history and recent findings"
              width={1600}
              height={1000}
              className="h-auto w-full"
              priority={false}
            />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {["Dashboard", "Assessments", "Vulnerabilities", "Attack library", "Models", "Reports"].map((t) => (
              <span key={t} className="rounded-md border bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground">{t}</span>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="section">
        <div className="container-page">
          <div className="max-w-2xl">
            <p className="eyebrow">Capabilities</p>
            <h2 className="heading-1 mt-3">Everything needed to assess an LLM application</h2>
            <p className="body-lg mt-4 text-muted-foreground">
              Ten security modules, one evidence model and reports that security teams, engineers and clients can all use.
            </p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <Card key={f.title} className="group p-6 transition-colors hover:border-primary/40">
                <div className="icon-tile"><f.icon className="h-5 w-5" aria-hidden /></div>
                <h3 className="mt-4 text-base font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </Card>
            ))}
          </div>
          <div className="mt-8">
            <Button variant="outline" asChild>
              <a href={REPO} target="_blank" rel="noreferrer">Browse the source <ArrowRight className="h-4 w-4" /></a>
            </Button>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-y bg-card/30">
        <div className="container-page section-tight">
          <div className="max-w-2xl">
            <p className="eyebrow">How it works</p>
            <h2 className="heading-2 mt-3">From connection to a defensible report in three steps</h2>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {steps.map((s, i) => (
              <div key={s.title} className="relative rounded-xl border bg-background p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold tabular-nums text-muted-foreground">STEP {i + 1}</span>
                  <s.icon className="h-5 w-5 text-primary" aria-hidden />
                </div>
                <h3 className="mt-4 text-base font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Coverage */}
      <section className="section">
        <div className="container-page grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <p className="eyebrow">Coverage</p>
            <h2 className="heading-1 mt-3">Mapped to the frameworks your reviewers already use</h2>
            <p className="body-lg mt-4 text-muted-foreground">
              Findings carry OWASP LLM Top 10, CWE and MITRE ATLAS mappings so risk conversations start from a shared vocabulary.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {["OWASP LLM Top 10 (2025)", "CWE", "MITRE ATLAS"].map((b) => (
                <span key={b} className="rounded-md border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground">{b}</span>
              ))}
            </div>
            <p className="mt-6 max-w-md text-sm leading-relaxed text-muted-foreground">
              Supply-chain compromise and training-data poisoning are explicitly out of scope for black-box assessment. The
              platform does not claim to test what it cannot observe.
            </p>
          </div>
          <div className="overflow-hidden rounded-xl border bg-card">
            <ul className="divide-y">
              {coverage.map(([id, title, body]) => (
                <li key={id} className="flex gap-4 p-4">
                  <span className="mt-0.5 w-14 shrink-0 font-mono text-xs font-semibold text-primary">{id}</span>
                  <div>
                    <p className="text-sm font-semibold">{title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-y bg-card/30">
        <div className="container-page py-10">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Layers, title: "84 modules", body: "Original procedures, no harmful payloads." },
              { icon: ShieldCheck, title: "Authorisation gated", body: "Documented scope on every assessment." },
              { icon: FileCheck2, title: "Evidence preserved", body: "Method, confidence and redacted proof." },
              { icon: KeyRound, title: "Your keys stay yours", body: "Encrypted BYOK credentials at rest." },
            ].map((x) => (
              <div key={x.title} className="flex gap-3">
                <x.icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
                <div>
                  <p className="text-sm font-semibold">{x.title}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{x.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* The project + creator */}
      <section className="section" id="project">
        <div className="container-page grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
          <div>
            <p className="eyebrow">The project</p>
            <h2 className="heading-1 mt-3">Built in the open, with evidence you can inspect.</h2>
            <p className="body-lg mt-4 text-muted-foreground">
              LLM Rakshak is an independent project built by Ishan Chowdhury, founder of ZeroDay Security Services. The attack
              modules, scoring model, detectors and report pipeline are all in the repository — so you can audit exactly
              what a finding means before you rely on it.
            </p>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              It is deliberately not a black-box scanner. The project records scope, expected behaviour, observed evidence,
              confidence and limitations for every test, and marks anything it could not verify instead of counting it as
              secure.
            </p>

            <dl className="mt-8 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border bg-card p-4">
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Repository</dt>
                <dd className="mt-1.5 text-sm font-medium">
                  <a href={REPO} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-primary">
                    <GithubIcon className="h-4 w-4" />ZeroDay-Security-Services/LLM_Rakshak
                  </a>
                </dd>
              </div>
              <div className="rounded-lg border bg-card p-4">
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">License</dt>
                <dd className="mt-1.5 text-sm font-medium">MIT</dd>
              </div>
              <div className="rounded-lg border bg-card p-4">
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Stack</dt>
                <dd className="mt-1.5 text-sm font-medium">FastAPI · MongoDB · Redis · Next.js 16</dd>
              </div>
              <div className="rounded-lg border bg-card p-4">
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Status</dt>
                <dd className="mt-1.5 flex items-center gap-2 text-sm font-medium">
                  <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden />Active development
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex flex-wrap gap-2">
              {stack.map((s) => (
                <span key={s} className="rounded-md border bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground">{s}</span>
              ))}
            </div>
          </div>

          <Card className="h-fit p-6">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary/15 text-lg font-semibold text-primary">IC</span>
              <div>
                <p className="text-base font-semibold">Ishan Chowdhury</p>
                <p className="text-sm text-muted-foreground">Founder, ZeroDay Security Services</p>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Ishan is the founder of ZeroDay Security Services, specialising in software development, AI penetration
              testing, VAPT, red teaming and DFIR. LLM Rakshak is the platform he built to make LLM security testing
              reproducible, inspectable and honest about what it can prove.
            </p>
            <dl className="mt-5 space-y-3 border-t pt-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-muted-foreground">Organisation</dt>
                <dd className="font-medium">ZeroDay Security Services</dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-muted-foreground">Project</dt>
                <dd className="font-medium">ZeroDay&apos;s LLM Rakshak</dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-muted-foreground">Contact</dt>
                <dd>
                  <a href="mailto:zerodaysecurityservices@gmail.com" className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
                    <Mail className="h-3.5 w-3.5" aria-hidden />Email
                  </a>
                </dd>
              </div>
            </dl>
            <Button className="mt-5 w-full" variant="outline" asChild>
              <a href={REPO} target="_blank" rel="noreferrer"><GithubIcon className="h-4 w-4" />Follow the project</a>
            </Button>
          </Card>
        </div>
      </section>

      {/* Open-source links */}
      <section className="border-y bg-card/30">
        <div className="container-page section-tight">
          <div className="grid gap-4 md:grid-cols-3">
            {[
              { icon: GithubIcon, title: "Read the code", body: "Inspect the modules, detectors and scoring logic before you run anything.", href: REPO, label: "Open repository" },
              { icon: FileCheck2, title: "Report an issue", body: "Found a bug or a false positive? Open an issue with the reproduction details.", href: `${REPO}/issues`, label: "Open issues" },
              { icon: Mail, title: "Talk to the founder", body: "Questions about deployment, methodology or a security disclosure.", href: "mailto:zerodaysecurityservices@gmail.com", label: "Send an email" },
            ].map((x) => (
              <div key={x.title} className="rounded-xl border bg-background p-5">
                <x.icon className="h-5 w-5 text-primary" aria-hidden />
                <h3 className="mt-3 text-sm font-semibold">{x.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{x.body}</p>
                <a href={x.href} target={x.href.startsWith("http") ? "_blank" : undefined} rel={x.href.startsWith("http") ? "noreferrer" : undefined} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                  {x.label} <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t">
        <div className="container-page section-tight">
          <div className="rounded-2xl border bg-card p-8 text-center md:p-12">
            <h2 className="heading-2">Find out what your model actually does.</h2>
            <p className="body-lg mx-auto mt-3 max-w-2xl text-muted-foreground">
              Run your first bounded assessment against an authorised target, then review the evidence in a report you can defend.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Button size="lg" asChild><Link href="/register">Open the workspace <ArrowRight className="h-4 w-4" /></Link></Button>
              <Button size="lg" variant="outline" asChild><a href={REPO} target="_blank" rel="noreferrer"><GithubIcon className="h-4 w-4" />View source</a></Button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
