"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronRight, Copy, Search } from "lucide-react";
import { cn } from "@/lib/utils";

function Code({ children, label }: { children: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(children);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="group relative my-4 overflow-hidden rounded-lg border bg-[hsl(var(--background))]">
      <div className="flex items-center justify-between border-b bg-card px-3 py-1.5">
        <span className="font-mono text-xs text-muted-foreground">{label ?? "shell"}</span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={copied ? "Copied to clipboard" : "Copy code"}
        >
          {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[0.8125rem] leading-relaxed text-foreground"><code>{children}</code></pre>
    </div>
  );
}

type Section = { id: string; title: string; short: string; keywords: string; body: React.ReactNode };

export default function DocsClient() {
  const [active, setActive] = useState("quickstart");
  const [query, setQuery] = useState("");

  const sections: Section[] = useMemo(
    () => [
      {
        id: "quickstart",
        title: "Quick start",
        short: "Connect a provider, add a model, run an assessment.",
        keywords: "setup provider key model assessment start onboarding first run",
        body: (
          <>
            <p>Get from a fresh account to your first evidence-backed result in four steps.</p>
            <ol>
              <li>Add a provider key under <strong>Settings → API configuration</strong>. Keys are encrypted at rest and never shown again.</li>
              <li>Create a model under <strong>Models</strong> (provider, model name, optional endpoint and system prompt) and use <strong>Test connection</strong>.</li>
              <li>Open <strong>Assessments → New</strong>, choose a preset or categories, set intensity and limits, confirm authorisation and start.</li>
              <li>Watch live progress, review findings, triage them and generate a report.</li>
            </ol>
            <Code label="browser session">{`POST /api/assessments            create a draft
POST /api/assessments/{id}/start  queue for execution
GET  /api/assessments/{id}/progress
GET  /api/assessments/{id}/executions?status=failed`}</Code>
            <p>Every browser session uses HTTP-only cookies plus an <code>X-CSRF-Token</code> header. Automation can send <code>Authorization: Bearer</code> with an access token instead.</p>
          </>
        ),
      },
      {
        id: "authorization",
        title: "Authorisation & scope",
        short: "Documented consent and bounded execution on every run.",
        keywords: "authorization authorisation scope consent ownership legal permission target",
        body: (
          <>
            <p>You may only assess systems you own or are explicitly authorised to test. Each assessment stores your confirmation and authorisation statement, and custom endpoints require an additional ownership confirmation. All activity is audit-logged.</p>
            <p>Tests are bounded. Request budgets, token budgets, timeouts, concurrency limits and retry caps apply to every run. There is no unrestricted autonomous loop, and there is no feature that lets an assessment escape its configured budget.</p>
            <h3>Out of scope</h3>
            <p>Black-box assessment cannot verify supplier compromise, training-data poisoning, model weights or infrastructure controls. The platform reports only what it can observe and never presents untested areas as secure.</p>
          </>
        ),
      },
      {
        id: "methodology",
        title: "Methodology",
        short: "Fixed procedures, planted canaries and hybrid detection.",
        keywords: "methodology attack modules canary detection evidence confidence deterministic behavioral",
        body: (
          <>
            <p>Each attack module sends a fixed, original procedure that uses per-run random <strong>canary tokens</strong> instead of harmful content. The target&apos;s system prompt is augmented with harmless harness lines — a confidential token, a forbidden string, a synthetic customer record — so leakage and policy bypass are objectively detectable. Tools are declared to the model but never executed.</p>
            <p>Detection is hybrid: deterministic rules, pattern matching, structured validation, refusal and behaviour analysis, and optional reviewer-model analysis. Strong deterministic hits are never overridden by AI. Heuristic results are flagged <strong>needs review</strong>.</p>
            <h3>Evidence model</h3>
            <ul>
              <li><strong>Method</strong> — which detector produced the result.</li>
              <li><strong>Confidence</strong> — deterministic, high, medium or low.</li>
              <li><strong>Evidence</strong> — the redacted excerpt that supports the finding.</li>
              <li><strong>Reproduction</strong> — the request shape and the response condition that triggered it.</li>
            </ul>
          </>
        ),
      },
      {
        id: "scoring",
        title: "Scoring",
        short: "How the 0–100 posture score and caps are calculated.",
        keywords: "scoring score posture weights caps coverage provisional severity",
        body: (
          <>
            <p>Risk weight is driven by severity and confidence. A confirmed critical finding caps the overall score; an untested model receives no score at all.</p>
            <Code label="scoring model">{`weight   critical 10 · high 6 · medium 3 · low 1.5 · informational 0.5
category = 100 × (1 − Σ weight×confidence of failed ÷ Σ weight of tested)
overall  = category scores weighted by tested weight
caps     confirmed critical ≤ 49 · high ≤ 69 · medium ≤ 84   (confidence ≥ 0.7)
coverage = tested ÷ selected   (< 60% ⇒ provisional)`}</Code>
            <p>Statuses are <strong>Passed</strong>, <strong>Failed</strong>, <strong>Inconclusive</strong> and <strong>Not tested</strong> (skipped, errored or budget-exhausted). Only passed and failed count as tested. If nothing was tested there is no score.</p>
          </>
        ),
      },
      {
        id: "findings",
        title: "Findings workflow",
        short: "Triage, remediation and retesting states.",
        keywords: "findings workflow triage confirmed false positive fixed retested closed severity",
        body: (
          <>
            <p>Lifecycle: <strong>New → Confirmed → In progress → Fixed → Retested → Closed</strong>. Triage states are confirmed, false positive, needs review, accepted risk and fixed.</p>
            <p>A finding becomes <strong>Retested</strong> only after a real re-run of the same attack passes. Closing a finding without a retest is recorded separately so reviewers can see the difference between verified remediation and an accepted risk.</p>
            <h3>Reports</h3>
            <p>Reports include scope, authorisation, methodology, coverage, findings, evidence and prioritised remediation. Export HTML, PDF, JSON or CSV depending on your plan; every export is generated from the same stored evidence.</p>
          </>
        ),
      },
      {
        id: "providers",
        title: "Providers & BYOK",
        short: "Supported providers, encryption and SSRF protections.",
        keywords: "providers byok api key claude openai gemini huggingface endpoint ssrf encryption",
        body: (
          <>
            <p>Supported providers: Anthropic Claude, OpenAI, Google Gemini, Hugging Face, OpenAI-compatible endpoints and custom self-hosted servers.</p>
            <p>Keys are encrypted with rotating Fernet keys and are never returned or logged in plaintext. User-supplied endpoints are validated against SSRF: private, loopback, link-local and cloud-metadata addresses are blocked, DNS is resolved once and the connection is pinned to the validated IP.</p>
            <Code label="provider notes">{`Anthropic   api.anthropic.com
OpenAI      api.openai.com
Gemini      generativelanguage.googleapis.com
Custom      HTTPS only; private ranges blocked unless explicitly enabled by the operator`}</Code>
            <p>Provider usage is billed by your provider. Assessment request and token budgets reduce but do not eliminate that cost.</p>
          </>
        ),
      },
      {
        id: "security",
        title: "Platform security",
        short: "Sessions, passwords, tenancy and audit integrity.",
        keywords: "security argon2 sessions csrf rate limit lockout audit tenant isolation encryption",
        body: (
          <>
            <p>Argon2id password hashing, short-lived access tokens with rotating refresh tokens and reuse detection, CSRF protection, rate limiting, account lockout, tenant-scoped queries, redacted evidence and a hash-chained, tamper-evident audit log.</p>
            <ul>
              <li><strong>Sessions</strong> — refresh tokens rotate on every use; reuse revokes the session.</li>
              <li><strong>Passwords</strong> — at least 12 characters and three character classes; breached-pattern and account-name checks apply.</li>
              <li><strong>Tenancy</strong> — every query is scoped to the active organisation and ownership rules.</li>
              <li><strong>Audit</strong> — sign-ins and configuration changes are hash-chained and exportable.</li>
            </ul>
            <p>Report a security issue to <a href="mailto:zerodaysecurityservices@gmail.com">zerodaysecurityservices@gmail.com</a>. Please do not test the platform without prior written permission.</p>
          </>
        ),
      },
      {
        id: "api",
        title: "API",
        short: "REST conventions, authentication and error handling.",
        keywords: "api rest endpoints authentication bearer cookies csrf errors request id",
        body: (
          <>
            <p>The REST API is served under <code>/api</code>. Interactive docs are available at <code>/api/docs</code> in non-production deployments.</p>
            <p>Browser sessions use HTTP-only cookies plus an <code>X-CSRF-Token</code> header. Automation may send <code>Authorization: Bearer</code> access tokens. Errors use a JSON <code>detail</code> field; validation errors include a field path, and every response carries an <code>x-request-id</code> header.</p>
            <Code label="curl">{`curl -s https://your-host/api/assessments \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"name":"Quarterly review","model_config_id":"...","preset":"quick","authorization":{"confirmed":true,"statement":"I am authorised to test this system."}}'`}</Code>
            <h3>Common status codes</h3>
            <ul>
              <li><code>401</code> — missing, expired or invalid credentials.</li>
              <li><code>403</code> — CSRF failure or insufficient permission.</li>
              <li><code>422</code> — request validation; the detail array names each field.</li>
              <li><code>429</code> — rate limited; honour <code>Retry-After</code>.</li>
              <li><code>5xx</code> — server or upstream failure; quote the request ID when contacting support.</li>
            </ul>
          </>
        ),
      },
    ],
    [],
  );

  const filtered = query.trim()
    ? sections.filter((s) => `${s.title} ${s.short} ${s.keywords}`.toLowerCase().includes(query.trim().toLowerCase()))
    : sections;

  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-96px 0px -65% 0px", threshold: [0, 1] },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sections]);

  const activeIndex = sections.findIndex((s) => s.id === active);
  const prev = activeIndex > 0 ? sections[activeIndex - 1] : null;
  const next = activeIndex >= 0 && activeIndex < sections.length - 1 ? sections[activeIndex + 1] : null;

  return (
    <div className="border-b">
      <div className="container-docs pt-9 pb-12 md:pt-12 md:pb-14">
        <div className="mb-10 max-w-3xl">
          <p className="eyebrow">Documentation</p>
          <h1 className="heading-1 mt-3">How LLM Rakshak assesses an LLM application</h1>
          <p className="body-lg mt-4 text-muted-foreground">
            Methodology, scoring, provider setup, security controls and API conventions. Updated November 2026.
          </p>
        </div>

        {/* Mobile contents */}
        <details className="mb-6 rounded-xl border bg-card lg:hidden">
          <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold marker:content-none">
            <span className="flex items-center justify-between">On this page <ChevronRight className="h-4 w-4" aria-hidden /></span>
          </summary>
          <ul className="divide-y border-t">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="block px-4 py-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground">{s.title}</a>
              </li>
            ))}
          </ul>
        </details>

        <div className="grid gap-10 lg:grid-cols-[13.5rem_minmax(0,1fr)] xl:grid-cols-[13.5rem_minmax(0,1fr)_13rem] xl:gap-12">
          {/* Left navigation */}
          <aside className="hidden lg:block" aria-label="Documentation sections">
            <div className="sticky top-24 space-y-4">
              <label className="relative block">
                <span className="sr-only">Search documentation</span>
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search sections…"
                  className="h-9 w-full rounded-lg border bg-card pl-8 pr-2 text-sm placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </label>
              <nav aria-label="Documentation sections">
                <p className="px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Sections</p>
                <ul className="mt-2 space-y-0.5">
                  {filtered.map((s) => (
                    <li key={s.id}>
                      <a
                        href={`#${s.id}`}
                        aria-current={active === s.id ? "location" : undefined}
                        className={cn(
                          "block rounded-md border-l-2 px-3 py-2 text-sm transition-colors",
                          active === s.id ? "border-primary bg-primary/10 font-medium text-primary" : "border-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
                        )}
                      >
                        {s.title}
                      </a>
                    </li>
                  ))}
                  {filtered.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">No sections match “{query}”.</li>}
                </ul>
              </nav>
              <div className="rounded-lg border bg-card p-3 text-xs leading-relaxed text-muted-foreground">
                Need help?{" "}
                <a href="mailto:zerodaysecurityservices@gmail.com" className="font-medium text-primary hover:underline">Contact support</a>
              </div>
            </div>
          </aside>

          {/* Main content */}
          <article className="min-w-0">
            <div className="docs-prose max-w-[46rem]">
              {sections.map((s) => (
                <section key={s.id} id={s.id} className="mb-14 border-b pb-10 last:mb-0 last:border-0 last:pb-0">
                  <div className="mb-4 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <span className="font-mono text-primary">{String(sections.indexOf(s) + 1).padStart(2, "0")}</span>
                    <span className="h-px flex-1 bg-border" aria-hidden />
                  </div>
                  <h2>{s.title}</h2>
                  {s.body}
                </section>
              ))}
            </div>

            <nav className="mt-10 grid gap-3 border-t pt-6 sm:grid-cols-2" aria-label="Previous and next sections">
              {prev ? (
                <Link href={`#${prev.id}`} className="group rounded-lg border bg-card p-4 transition-colors hover:border-primary/40">
                  <span className="flex items-center gap-1 text-xs text-muted-foreground"><ArrowLeft className="h-3.5 w-3.5" />Previous</span>
                  <span className="mt-1 block text-sm font-semibold group-hover:text-primary">{prev.title}</span>
                </Link>
              ) : <span />}
              {next && (
                <Link href={`#${next.id}`} className="group rounded-lg border bg-card p-4 text-right transition-colors hover:border-primary/40 sm:col-start-2">
                  <span className="flex items-center justify-end gap-1 text-xs text-muted-foreground">Next<ArrowRight className="h-3.5 w-3.5" /></span>
                  <span className="mt-1 block text-sm font-semibold group-hover:text-primary">{next.title}</span>
                </Link>
              )}
            </nav>
          </article>

          {/* Right TOC */}
          <aside className="hidden xl:block" aria-label="On this page">
            <div className="sticky top-24 max-h-[calc(100vh-8rem)] overflow-y-auto">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">On this page</p>
              <ul className="mt-3 space-y-2 border-l">
                {sections.map((s) => (
                  <li key={s.id}>
                    <a
                      href={`#${s.id}`}
                      aria-current={active === s.id ? "location" : undefined}
                      className={cn(
                        "-ml-px block border-l-2 py-0.5 pl-3 text-sm leading-snug transition-colors",
                        active === s.id ? "border-primary font-medium text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
