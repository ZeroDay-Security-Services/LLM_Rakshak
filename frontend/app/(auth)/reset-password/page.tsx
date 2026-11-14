"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { KeyRound } from "lucide-react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Field } from "@/components/ui/primitives";
import { PasswordField, pwRules } from "@/components/password-field";
import { ErrorNote } from "@/components/shared";
import { api, ApiError } from "@/lib/api";

function Form() {
  const token = useSearchParams().get("token") ?? "";
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [err, setErr] = useState<ApiError | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setErr(null);
    const next: Record<string, string> = {};
    if (!pwRules(pw).every((r) => r.ok)) next.password = "Choose a password that meets all the requirements.";
    if (confirm !== pw) next.confirm = "Passwords do not match.";
    setFieldErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await api("/auth/reset-password", { method: "POST", body: { token, password: pw } });
      router.replace("/login?reset=1");
    } catch (x) {
      const er = x as ApiError;
      setErr(er);
      if (er.errors?.length) setFieldErrors(Object.fromEntries(er.errors.map((f) => [f.field, f.message])));
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <Card className="shadow-lg">
        <CardContent className="space-y-4 p-8 text-center">
          <KeyRound className="mx-auto h-8 w-8 text-warning" />
          <div>
            <p className="font-semibold">This reset link is invalid</p>
            <p className="mt-1 text-sm text-muted-foreground">The link is missing a token. Request a new reset email.</p>
          </div>
          <Button asChild>
            <Link href="/forgot-password">Request a new link</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle className="text-xl">Choose a new password</CardTitle>
        <CardDescription>The link is single-use and expires one hour after it was requested.</CardDescription>
      </CardHeader>
      <CardContent>
        <form ref={formRef} onSubmit={submit} className="space-y-4" noValidate>
          <ErrorNote error={err} onRetry={err?.kind === "network" || err?.kind === "timeout" || err?.kind === "unavailable" ? () => formRef.current?.requestSubmit() : undefined} />
          <Field label="New password" htmlFor="pw" error={fieldErrors.password}>
            <PasswordField id="pw" value={pw} onChange={setPw} autoComplete="new-password" showRules invalid={!!fieldErrors.password} />
          </Field>
          <Field label="Confirm new password" htmlFor="pw2" error={fieldErrors.confirm}>
            <PasswordField id="pw2" value={confirm} onChange={setConfirm} autoComplete="new-password" invalid={!!fieldErrors.confirm} />
          </Field>
          <Button type="submit" className="w-full" size="lg" loading={busy} disabled={busy}>Update password</Button>
          <Link href="/login" className="block text-center text-sm text-muted-foreground hover:text-foreground">Back to sign in</Link>
        </form>
      </CardContent>
    </Card>
  );
}

export default function Reset() {
  return (
    <Suspense>
      <Form />
    </Suspense>
  );
}
