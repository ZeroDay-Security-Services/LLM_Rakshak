"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Field, Input } from "@/components/ui/primitives";
import { PasswordField, pwRules } from "@/components/password-field";
import { ErrorNote } from "@/components/shared";
import { api, ApiError } from "@/lib/api";

export default function Register() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [f, setF] = useState({ name: "", email: "", organization: "", password: "", confirm: "" });
  const [err, setErr] = useState<ApiError | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((prev) => ({ ...prev, [k]: e.target.value }));

  function validate() {
    const next: Record<string, string> = {};
    if (!f.name.trim()) next.name = "Enter your full name.";
    if (!f.email.trim()) next.email = "Enter your work email.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) next.email = "Enter a valid email address.";
    if (!pwRules(f.password, f.email).every((r) => r.ok)) next.password = "Choose a password that meets all three requirements.";
    if (f.confirm !== f.password) next.confirm = "Passwords do not match.";
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setErr(null);
    if (!validate()) return;
    setBusy(true);
    try {
      await api("/auth/register", {
        method: "POST",
        body: {
          name: f.name.trim(),
          email: f.email.trim(),
          password: f.password,
          organization: f.organization.trim() || undefined,
        },
      });
      router.push("/login?registered=1");
    } catch (x) {
      const er = x as ApiError;
      setErr(er);
      if (er.errors?.length) {
        setFieldErrors(Object.fromEntries(er.errors.map((field) => [field.field, field.message])));
        const first = er.errors[0]?.field;
        if (first) document.getElementById(first)?.focus();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle className="text-xl">Create your account</CardTitle>
        <CardDescription>Start assessing your LLM applications in minutes.</CardDescription>
      </CardHeader>
      <CardContent>
        <form ref={formRef} onSubmit={submit} className="space-y-4" noValidate>
          <ErrorNote error={err} onRetry={err?.kind === "network" || err?.kind === "timeout" || err?.kind === "unavailable" ? () => formRef.current?.requestSubmit() : undefined} />
          <Field label="Full name" htmlFor="name" error={fieldErrors.name}>
            <Input id="name" value={f.name} onChange={set("name")} required maxLength={100} autoComplete="name" autoFocus disabled={busy} />
          </Field>
          <Field label="Work email" htmlFor="email" error={fieldErrors.email}>
            <Input id="email" type="email" value={f.email} onChange={set("email")} required autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} disabled={busy} />
          </Field>
          <Field label="Organization (optional)" htmlFor="organization" hint="Used for your workspace name." error={fieldErrors.organization}>
            <Input id="organization" value={f.organization} onChange={set("organization")} maxLength={120} autoComplete="organization" disabled={busy} />
          </Field>
          <Field label="Password" htmlFor="password" error={fieldErrors.password}>
            <PasswordField
              id="password"
              value={f.password}
              onChange={(v) => setF({ ...f, password: v })}
              autoComplete="new-password"
              showRules
              email={f.email}
              invalid={!!fieldErrors.password}
            />
          </Field>
          <Field label="Confirm password" htmlFor="confirm" error={fieldErrors.confirm}>
            <PasswordField id="confirm" value={f.confirm} onChange={(v) => setF({ ...f, confirm: v })} autoComplete="new-password" invalid={!!fieldErrors.confirm} />
          </Field>
          <Button type="submit" className="w-full" size="lg" loading={busy} disabled={busy}>Create account</Button>
          <p className="text-center text-xs leading-relaxed text-muted-foreground">
            By registering you agree to the <Link href="/terms" className="font-medium text-primary hover:underline">Terms</Link> and{" "}
            <Link href="/privacy" className="font-medium text-primary hover:underline">Privacy Policy</Link>.
          </p>
          <p className="text-center text-sm text-muted-foreground">
            Already registered?{" "}
            <Link href="/login" className="font-medium text-primary hover:underline">Sign in</Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
