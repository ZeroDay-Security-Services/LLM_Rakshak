"use client";
import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export type LegalSection = { title: string; paragraphs: string[] };
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export function LegalPage({ title, intro, effective, sections }: { title: string; intro: string; effective: string; sections: LegalSection[] }) {
  const [active, setActive] = useState(slug(sections[0]?.title ?? ""));

  useEffect(() => {
    const els = sections.map((s) => document.getElementById(slug(s.title))).filter(Boolean) as HTMLElement[];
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

  return (
    <main id="main-content" className="border-b">
      <div className="container-page py-10 lg:py-14">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_14rem] lg:gap-16">
          <div className="min-w-0">
            <header className="max-w-[820px] border-b pb-8">
              <p className="eyebrow">Legal</p>
              <h1 className="heading-1 mt-3">{title}</h1>
              <p className="mt-3 text-sm text-muted-foreground">ZeroDay Security Services · Effective {effective}</p>
              <p className="legal-prose mt-6">{intro}</p>
              <div className="mt-5 flex flex-wrap items-center gap-3 no-print">
                <Button variant="outline" size="sm" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" /> Print this page
                </Button>
                <span className="text-xs text-muted-foreground">This page is formatted for A4 and Letter printing.</span>
              </div>
            </header>

            <details className="mt-6 rounded-xl border bg-card no-print lg:hidden">
              <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold marker:content-none">On this page</summary>
              <ul className="divide-y border-t">
                {sections.map((s) => (
                  <li key={s.title}>
                    <a href={`#${slug(s.title)}`} className="block px-4 py-2.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground">{s.title}</a>
                  </li>
                ))}
              </ul>
            </details>

            <div className="legal-prose mt-8 max-w-[820px]">
              {sections.map((s) => (
                <section key={s.title} id={slug(s.title)} className="print-break-avoid">
                  <h2>{s.title}</h2>
                  {s.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
                </section>
              ))}
              <div className="mt-10 rounded-lg border bg-card p-4 text-sm not-prose">
                <p className="font-medium text-foreground">Questions about this policy?</p>
                <p className="mt-1 text-muted-foreground">
                  Email{" "}
                  <a href="mailto:zerodaysecurityservices@gmail.com" className="font-medium text-primary hover:underline">zerodaysecurityservices@gmail.com</a>{" "}
                  and we will respond within 30 days.
                </p>
              </div>
            </div>
          </div>

          <aside className="hidden lg:block no-print" aria-label="On this page">
            <div className="sticky top-24">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">On this page</p>
              <ul className="mt-3 space-y-2 border-l">
                {sections.map((s) => {
                  const id = slug(s.title);
                  return (
                    <li key={s.title}>
                      <a
                        href={`#${id}`}
                        aria-current={active === id ? "location" : undefined}
                        className={cn(
                          "-ml-px block border-l-2 py-0.5 pl-3 text-sm leading-snug transition-colors",
                          active === id ? "border-primary font-medium text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {s.title}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
