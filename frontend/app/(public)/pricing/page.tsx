import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";

export const metadata = { title: "Pricing" };

const plans = [
  {
    name: "Free",
    price: "$0",
    sub: "forever",
    blurb: "Evaluate the platform on a small number of authorised targets.",
    cta: "Start free",
    href: "/register",
    highlight: false,
    feats: ["5 assessments per month", "Basic vulnerability modules", "HTML & JSON reports", "120 requests per assessment", "Basic analytics"],
  },
  {
    name: "Researcher",
    price: "$29",
    sub: "per month",
    blurb: "For independent researchers and consultants running regular assessments.",
    cta: "Get started",
    href: "/register",
    highlight: true,
    feats: ["60 assessments per month", "Advanced attack modules", "PDF, HTML, JSON & CSV reports", "1,000 requests per assessment", "AI-assisted analysis", "Custom attacks & extended analytics"],
  },
  {
    name: "Enterprise",
    price: "Custom",
    sub: "annual or monthly",
    blurb: "For security teams that need scale, roles and higher limits.",
    cta: "Contact us",
    href: "mailto:zerodaysecurityservices@gmail.com",
    highlight: false,
    feats: ["Up to 1,000 assessments per month", "All attack modules and custom attacks", "Up to 200 members with RBAC", "5,000 requests per assessment", "10 concurrent assessments", "Priority support"],
  },
];

const rows: [string, string, string, string][] = [
  ["Assessments per month", "5", "60", "1,000"],
  ["Requests per assessment", "120", "1,000", "5,000"],
  ["Concurrent assessments", "1", "3", "10"],
  ["Attack modules", "Basic", "Basic + advanced", "Basic + advanced"],
  ["Report formats", "HTML, JSON", "HTML, JSON, CSV, PDF", "HTML, JSON, CSV, PDF"],
  ["AI-assisted analysis", "—", "Included", "Included"],
  ["Custom attacks", "—", "Included", "Included"],
  ["Team members", "1", "1", "Up to 200"],
  ["Analytics", "Basic", "Extended", "Extended"],
  ["Support", "Community", "Email", "Priority"],
];

const faqs = [
  ["Do I need my own model API key?", "Yes. You bring your own provider key (Claude, OpenAI, Gemini, Hugging Face, OpenAI-compatible or a self-hosted endpoint). Keys are encrypted at rest and are never returned in plaintext."],
  ["What counts as an assessment?", "One assessment is one configured run against one model target, regardless of how many attack modules it executes. Draft assessments are not counted."],
  ["Are provider usage costs included?", "No. Your provider bills you directly for the tokens your model consumes. The platform's request and token budgets reduce, but do not eliminate, that cost."],
  ["What happens when I reach my monthly limit?", "New assessments are blocked until the next billing period or an upgrade. Existing results, reports and findings remain available."],
  ["Can I change plan later?", "Yes. Plan entitlements are enforced server-side and take effect immediately after a plan change. Downgrades keep existing reports accessible."],
  ["How do I buy the Enterprise plan?", "Contact zerodaysecurityservices@gmail.com with your expected assessment volume, team size and procurement requirements."],
];

function Cell({ value }: { value: string }) {
  if (value === "Included") return <Check className="mx-auto h-4 w-4 text-success" aria-label="Included" />;
  if (value === "—") return <Minus className="mx-auto h-4 w-4 text-muted-foreground" aria-label="Not included" />;
  return <span>{value}</span>;
}

export default function Pricing() {
  return (
    <main>
      <section className="border-b">
        <div className="container-page page-hero text-center">
          <p className="eyebrow">Pricing</p>
          <h1 className="heading-1 mx-auto mt-3 max-w-2xl">Simple plans, backend-enforced limits</h1>
          <p className="body-lg mx-auto mt-4 max-w-2xl text-muted-foreground">
            Bring your own model keys. Provider usage is billed by your provider; the platform limits what each assessment can spend.
          </p>
        </div>
      </section>

      <section className="section-tight">
        <div className="container-page">
          <div className="grid items-stretch gap-5 lg:grid-cols-3">
            {plans.map((p) => (
              <Card key={p.name} className={p.highlight ? "relative flex h-full flex-col border-primary p-6 ring-1 ring-primary/20 md:p-7" : "flex h-full flex-col p-6 md:p-7"}>
                {p.highlight && (
                  <span className="absolute -top-3 left-6 rounded-md bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">Most popular</span>
                )}
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold">{p.name}</h2>
                  {p.highlight && <Badge variant="primary">Best value</Badge>}
                </div>
                <p className="mt-2 min-h-[2.5rem] text-sm leading-relaxed text-muted-foreground">{p.blurb}</p>
                <p className="mt-4 text-4xl font-semibold tracking-tight">
                  {p.price}
                  <span className="ml-2 text-sm font-normal text-muted-foreground">{p.sub}</span>
                </p>
                <ul className="mt-6 flex-1 space-y-2.5">
                  {p.feats.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Button className="mt-6 w-full" size="lg" variant={p.highlight ? "default" : "outline"} asChild>
                  <Link href={p.href}>{p.cta}</Link>
                </Button>
              </Card>
            ))}
          </div>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            All plan limits are enforced server-side. Questions?{" "}
            <a href="mailto:zerodaysecurityservices@gmail.com" className="font-medium text-primary hover:underline">zerodaysecurityservices@gmail.com</a>
          </p>
        </div>
      </section>

      <section className="border-y bg-card/30">
        <div className="container-page section-tight">
          <div className="max-w-2xl">
            <p className="eyebrow">Compare</p>
            <h2 className="heading-2 mt-3">Plan comparison</h2>
          </div>
          <div className="mt-7 overflow-x-auto rounded-xl border bg-background">
            <table className="w-full min-w-[680px] border-collapse text-sm">
              <thead>
                <tr className="border-b bg-card/60">
                  <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Feature</th>
                  <th scope="col" className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">Free</th>
                  <th scope="col" className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-primary">Researcher</th>
                  <th scope="col" className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">Enterprise</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, free, researcher, enterprise]) => (
                  <tr key={label} className="border-b last:border-0">
                    <th scope="row" className="px-4 py-3 text-left font-medium">{label}</th>
                    <td className="px-4 py-3 text-center text-muted-foreground">{<Cell value={free} />}</td>
                    <td className="px-4 py-3 text-center">{<Cell value={researcher} />}</td>
                    <td className="px-4 py-3 text-center text-muted-foreground">{<Cell value={enterprise} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container-page grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="eyebrow">Billing FAQ</p>
            <h2 className="heading-2 mt-3">Questions before you start</h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Still unsure which plan fits? Email <a href="mailto:zerodaysecurityservices@gmail.com" className="font-medium text-primary hover:underline">zerodaysecurityservices@gmail.com</a> and we will map your assessment volume to a plan.
            </p>
          </div>
          <div className="divide-y rounded-xl border bg-card">
            {faqs.map(([q, a]) => (
              <details key={q} className="group px-5 py-4 open:bg-accent/20">
                <summary className="cursor-pointer list-none text-sm font-semibold marker:content-none">
                  <span className="flex items-center justify-between gap-3">
                    {q}
                    <span className="text-lg leading-none text-muted-foreground transition-transform group-open:rotate-45" aria-hidden>+</span>
                  </span>
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
