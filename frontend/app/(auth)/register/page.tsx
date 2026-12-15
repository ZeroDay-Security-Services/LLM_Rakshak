"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Field, Input } from "@/components/ui/primitives";
import { AuthModeSwitch } from "@/components/auth-mode-switch";
import { PasswordField, PasswordStrength, pwRules } from "@/components/password-field";
import { ErrorNote } from "@/components/shared";
import { api, ApiError } from "@/lib/api";
import { cleanLine } from "@/lib/utils";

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
    if (!cleanLine(f.name)) next.name = "Enter your full name.";
    if (!cleanLine(f.email)) next.email = "Enter your work email.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanLine(f.email))) next.email = "Enter a valid email address.";
    if (!pwRules(f.password, f.email).every((r) => r.ok)) next.password = "Choose a password that meets all three requirements.";
    if (f.confirm !== f.password) next.confirm = "Passwords do not match.";
    setFieldErrors(next);
    const first = next.name ? "name" : next.email ? "email" : next.password ? "password" : next.confirm ? "confirm" : null;
    if (first) document.getElementById(first)?.focus();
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
          name: cleanLine(f.name),
          email: cleanLine(f.email),
          password: f.password,
          organization: cleanLine(f.organization) || undefined,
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
    <div className="panel rounded-2xl p-5 sm:p-6">
      <AuthModeSwitch mode="register" />

      <div className="mt-4 space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Create your account</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Free and open source — every scanner module and report format included.
        </p>
      </div>

      <form ref={formRef} onSubmit={submit} className="mt-4 space-y-3.5" noValidate>
        <ErrorNote
          error={err}
          onRetry={
            err?.kind === "network" || err?.kind === "timeout" || err?.kind === "unavailable"
              ? () => formRef.current?.requestSubmit()
              : undefined
          }
        />
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Full name" htmlFor="name" error={fieldErrors.name}>
            <Input id="name" value={f.name} onChange={set("name")} required maxLength={100} autoComplete="name" autoFocus disabled={busy} />
          </Field>
          <Field label="Organization" htmlFor="organization" error={fieldErrors.organization}>
            <Input
              id="organization"
              value={f.organization}
              onChange={set("organization")}
              maxLength={120}
              autoComplete="organization"
              placeholder="Optional"
              disabled={busy}
            />
          </Field>
        </div>
        <Field label="Work email" htmlFor="email" error={fieldErrors.email}>
          <Input
            id="email"
            type="email"
            value={f.email}
            onChange={set("email")}
            required
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            disabled={busy}
          />
        </Field>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Password" htmlFor="password" error={fieldErrors.password}>
            <PasswordField
              id="password"
              value={f.password}
              onChange={(v) => setF({ ...f, password: v })}
              autoComplete="new-password"
              showRules
              rulesId="password-rules-mobile"
              rulesClassName="sm:hidden"
              aria-describedby="password-rules-mobile password-rules-desktop"
              email={f.email}
              invalid={!!fieldErrors.password}
            />
          </Field>
          <Field label="Confirm password" htmlFor="confirm" error={fieldErrors.confirm}>
            <PasswordField
              id="confirm"
              value={f.confirm}
              onChange={(v) => setF({ ...f, confirm: v })}
              autoComplete="new-password"
              invalid={!!fieldErrors.confirm}
            />
          </Field>
        </div>
        <PasswordStrength id="password-rules-desktop" className="hidden sm:block" value={f.password} email={f.email} />
        <Button type="submit" className="h-11 w-full" loading={busy} disabled={busy}>
          Create account
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
