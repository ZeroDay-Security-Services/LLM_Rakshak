"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { Users } from "lucide-react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/primitives";
import { ErrorNote } from "@/components/shared";
import { api, ApiError } from "@/lib/api";

function Accept() {
  const token = useSearchParams().get("token");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);

  async function go() {
    setBusy(true);
    setErr(null);
    try {
      await api("/orgs/invitations/accept", { method: "POST", body: { token } });
      toast.success("You joined the organization");
      router.replace("/dashboard");
    } catch (x) {
      const e = x as ApiError;
      if (e.status === 401) router.replace("/login?next=/accept-invite");
      else setErr(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl"><Users className="h-5 w-5 text-primary" />Join organization</CardTitle>
        <CardDescription>Sign in with the invited email address, then accept the invitation.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ErrorNote error={err} />
        <Button onClick={go} loading={busy} disabled={!token} className="w-full" size="lg">Accept invitation</Button>
        {!token && <p className="text-center text-sm text-danger">This invitation link is missing its token.</p>}
        <div className="text-center">
          <Link href="/login" className="text-sm font-medium text-primary hover:underline">Sign in first</Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Accept />
    </Suspense>
  );
}
