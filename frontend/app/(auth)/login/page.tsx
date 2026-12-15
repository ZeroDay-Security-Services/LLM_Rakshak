"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button, Field, Input } from "@/components/ui/primitives";
import { AuthModeSwitch } from "@/components/auth-mode-switch";
import { PasswordField } from "@/components/password-field";
import { ErrorNote } from "@/components/shared";
import { api, ApiError } from "@/lib/api";
import { cleanLine } from "@/lib/utils";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const formRef = useRef<HTMLFormElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<ApiError | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const registered = params.get("registered") === "1";
  const reset = params.get("reset") === "1";

  function validate() {
    const next: Record<string, string> = {};
    const addr = cleanLine(email);
    if (!addr) next.email = "Enter your email address.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) next.email = "Enter a valid email address.";
    if (!password) next.password = "Enter your password.";
    setFieldErrors(next);
    const first = next.email ? "email" : next.password ? "password" : null;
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
      await api("/auth/login", { method: "POST", body: { email: cleanLine(email), password } });
      router.replace("/dashboard");
      router.refresh();
    } catch (x) {
      const er = x as ApiError;
      setErr(er);
      if (er.errors?.length) {
        setFieldErrors(Object.fromEntries(er.errors.map((f) => [f.field, f.message])));
        const first = er.errors[0]?.field;
        if (first) document.getElementById(first)?.focus();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel rounded-2xl p-5 sm:p-6">
      <AuthModeSwitch mode="login" />

      <div className="mt-4 space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">Welcome back to ZeroDay&apos;s LLM Rakshak.</p>
      </div>

      <form ref={formRef} onSubmit={submit} className="mt-4 space-y-3.5" noValidate>
        {registered && (
          <p role="status" className="flex items-start gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-2.5 text-sm text-success">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            Account created — sign in to get started.
          </p>
        )}
        {reset && (
          <p role="status" className="flex items-start gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-2.5 text-sm text-success">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            Password updated — sign in with your new password.
          </p>
        )}
        <ErrorNote
          error={err}
          onRetry={
            err?.kind === "network" || err?.kind === "timeout" || err?.kind === "unavailable"
              ? () => formRef.current?.requestSubmit()
              : undefined
          }
        />
        <Field label="Email" htmlFor="email" error={fieldErrors.email}>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
            disabled={busy}
          />
        </Field>
        <Field
          label="Password"
          htmlFor="password"
          error={fieldErrors.password}
          action={
            <Link href="/forgot-password" className="text-xs font-medium text-primary hover:underline">
              Forgot password?
            </Link>
          }
        >
          <PasswordField id="password" value={password} onChange={setPassword} autoComplete="current-password" invalid={!!fieldErrors.password} />
        </Field>
        <Button type="submit" className="h-11 w-full" loading={busy} disabled={busy}>
          Sign in
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          New to Rakshak?{" "}
          <Link href="/register" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </div>
  );
}

export default function Login() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
