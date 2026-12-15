"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowLeft, MailCheck } from "lucide-react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Field, Input } from "@/components/ui/primitives";
import { ErrorNote } from "@/components/shared";
import { api, ApiError } from "@/lib/api";
import { cleanLine } from "@/lib/utils";

export default function Forgot() {
  const formRef = useRef<HTMLFormElement>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [fieldError, setFieldError] = useState("");
  const [err, setErr] = useState<ApiError | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setErr(null);
    setFieldError("");
    if (!cleanLine(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanLine(email))) {
      setFieldError("Enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      await api("/auth/forgot-password", { method: "POST", body: { email: cleanLine(email) } });
      setDone(true);
    } catch (x) {
      setErr(x as ApiError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle className="text-xl">Reset your password</CardTitle>
        <CardDescription>We will email a one-hour reset link if the account exists.</CardDescription>
      </CardHeader>
      <CardContent>
        {done ? (
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3 rounded-lg border border-success/30 bg-success/10 px-3.5 py-3 text-success">
              <MailCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <p className="leading-relaxed">If an account exists for <strong className="font-semibold">{cleanLine(email)}</strong>, a reset link has been sent.</p>
            </div>
            <Button asChild variant="outline" className="w-full">
              <Link href="/login"><ArrowLeft className="h-4 w-4" />Back to sign in</Link>
            </Button>
          </div>
        ) : (
          <form ref={formRef} onSubmit={submit} className="space-y-4" noValidate>
            <ErrorNote error={err} onRetry={err?.kind === "network" || err?.kind === "timeout" || err?.kind === "unavailable" ? () => formRef.current?.requestSubmit() : undefined} />
            <Field label="Email" htmlFor="email" error={fieldError}>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} autoFocus />
            </Field>
            <Button type="submit" className="w-full" size="lg" loading={busy} disabled={busy}>Send reset link</Button>
            <Link href="/login" className="flex items-center justify-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-3.5 w-3.5" />Back to sign in
            </Link>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
