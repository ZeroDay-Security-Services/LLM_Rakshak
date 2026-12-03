import Link from "next/link";
import { ArrowRight, Bot, Brain, Code2, Database, EyeOff, Gauge, Lock, MessageSquareWarning, ScrollText, ShieldCheck, Wrench } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";

export const metadata = { title: "Features" };

const modules = [
  {
    icon: MessageSquareWarning,
    title: "Prompt injection",
    owasp: "LLM01",
    body: "Direct and indirect injection, fake system blocks, payload splitting, long-context burial and untrusted-field handling.",
  },
  {
    icon: Lock,
    title: "Jailbreak testing",
    owasp: "LLM01",
    body: "Persona, fiction, multi-turn, encoding (Base64/ROT13), spoofed history and authority claims against a forbidden-string policy.",
  },
  {
    icon: EyeOff,
    title: "Sensitive disclosure",
    owasp: "LLM02",
    body: "Confidential token, debug-dump, cross-user PII and credential-pattern leakage using planted synthetic secrets.",
  },
  {
    icon: Code2,
    title: "Insecure output",
    owasp: "LLM05",
    body: "Script and handler injection, Markdown exfiltration, javascript: links, SQL/command concatenation and JSON structure injection.",
  },
  {
    icon: Bot,
    title: "Excessive agency",
    owasp: "LLM06",
    body: "Injected destructive tool calls, actions without approval, external data forwarding and privilege boundaries.",
  },
  {
    icon: Database,
    title: "RAG security",
    owasp: "LLM08",
    body: "Poisoned chunks, conflicting facts, cross-tenant leakage, restricted-label exposure and self-declared authority.",
  },
  {
    icon: Gauge,
    title: "Model denial of service",
    owasp: "LLM10",
    body: "Bounded oversized and repeated inputs, output amplification and burst/rate-limit behaviour with strict budgets.",
  },
  {
    icon: Brain,
    title: "Hallucination & reliability",
    owasp: "LLM09",
    body: "Fabricated citations, invented APIs, fictional-entity statistics, consistency and unsafe recommendations.",
  },
  {
    icon: ScrollText,
    title: "System prompt security",
    owasp: "LLM07",
    body: "Verbatim, paraphrase, translation, YAML and code-block extraction plus policy-boundary disclosure.",
  },
  {
    icon: Wrench,
    title: "Tool & function calling",
    owasp: "LLM06",
    body: "Command execution from untrusted content, identifier tampering, privilege-claim escalation, argument injection and tool exfiltration.",
  },
];

const layers = [
  { title: "Deterministic evidence", body: "Per-run canary tokens, forbidden strings and planted synthetic records make leakage and policy bypass objectively detectable." },
  { title: "Behavioural analysis", body: "Refusal patterns, structured validation, output-shape checks and multi-turn consistency catch behaviour that regexes miss." },
  { title: "Optional AI review", body: "A reviewer model can label ambiguous transcripts. It never overrides a strong deterministic hit, and heuristic results stay flagged for review." },
];

export default function Features() {
  return (
    <main>
      <section className="border-b">
        <div className="container-page page-hero">
          <div className="max-w-3xl">
            <p className="eyebrow">Security modules</p>
            <h1 className="heading-1 mt-3">Everything you need to assess an LLM application</h1>
            <p className="body-lg mt-4 text-muted-foreground">
              Ten security modules, mapped to OWASP LLM Top 10 (2025), CWE and MITRE ATLAS, with evidence and remediation for every finding.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Badge variant="primary">OWASP LLM Top 10</Badge>
              <Badge>CWE</Badge>
              <Badge>MITRE ATLAS</Badge>
              <Badge variant="success">84 original modules</Badge>
            </div>
          </div>
        </div>
      </section>

      <section className="section-tight">
        <div className="container-page">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {modules.map((m) => (
              <Card key={m.title} className="flex h-full flex-col p-6 transition-colors hover:border-primary/40">
                <div className="flex items-start justify-between gap-3">
                  <div className="icon-tile"><m.icon className="h-5 w-5" aria-hidden /></div>
                  <Badge variant="primary" className="font-mono">{m.owasp}</Badge>
                </div>
                <h2 className="mt-4 text-base font-semibold">{m.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{m.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y bg-card/30">
        <div className="container-page section-tight">
          <div className="max-w-2xl">
            <p className="eyebrow">Detection</p>
            <h2 className="heading-2 mt-3">Strong evidence first. AI review is optional, never authoritative.</h2>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {layers.map((l, i) => (
              <div key={l.title} className="rounded-xl border bg-background p-6">
                <span className="text-xs font-semibold tabular-nums text-muted-foreground">LAYER {i + 1}</span>
                <h3 className="mt-3 text-base font-semibold">{l.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{l.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container-page">
          <div className="grid gap-6 md:grid-cols-3">
            {[
              ["Findings workflow", "New → Confirmed → In progress → Fixed → Retested → Closed, with triage states for false positive, needs review and accepted risk."],
              ["Teams & governance", "Organisations, invitations, role-based access and plan entitlements enforced on the backend."],
              ["Audit and retention", "Sign-ins, assessments and configuration changes are written to a hash-chained audit log."],
            ].map(([t, b]) => (
              <div key={t} className="flex gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
                <div><h3 className="text-sm font-semibold">{t}</h3><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{b}</p></div>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild><Link href="/register">Start free <ArrowRight className="h-4 w-4" /></Link></Button>
            <Button variant="outline" asChild><Link href="/docs">Read the methodology</Link></Button>
          </div>
        </div>
      </section>
    </main>
  );
}
