"use client";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, Input, Skeleton } from "@/components/ui/primitives";
import { PageHeader } from "@/components/shared";
import { useApi, useDebounced } from "@/lib/hooks";
import { CATEGORY_LABELS, cleanLine } from "@/lib/utils";

export default function Attacks() {
  const [q, setQ] = useState("");
  const dq = useDebounced(cleanLine(q));
  const d = useApi<any>("/attacks", { q: dq, size: 100 });
  const items = d.data?.items ?? [];
  const groups = Object.entries(CATEGORY_LABELS)
    .map(([key, label]) => ({ key, label, items: items.filter((a: any) => a.category === key) }))
    .filter((g) => g.items.length > 0);

  return (
    <>
      <PageHeader
        title="Attack reference"
        crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Attack reference" }]}
        description="Built-in test modules used by assessments. Runs select these automatically from the scope you choose."
      />
      <div className="mb-3">
        <Input className="max-w-xs" placeholder="Search attack names…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search attacks" />
      </div>
      {!d.data ? (
        <Skeleton className="h-80" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {groups.map((g) => (
            <Card key={g.key}>
              <CardHeader>
                <CardTitle>{g.label}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5 text-sm">
                  {g.items.map((a: any) => (
                    <li key={a.attack_id} className="text-muted-foreground">{a.name}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
          {groups.length === 0 && (
            <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">No attacks match “{q}”.</p>
          )}
        </div>
      )}
    </>
  );
}
