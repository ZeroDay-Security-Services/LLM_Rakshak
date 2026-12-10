"use client";
import { useState } from "react";
import { Eye, EyeOff, Check, X } from "lucide-react";
import { Input } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export const pwRules = (p: string, email = "") => {
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^\w\s]/].filter((r) => r.test(p)).length;
  const emailName = email.split("@")[0]?.toLowerCase() ?? "";
  return [
    { ok: p.length >= 12 && p.length <= 128, label: "12–128 characters" },
    { ok: classes >= 3, label: "3 of: lower, upper, digit, symbol" },
    ...(emailName.length >= 4 ? [{ ok: !p.toLowerCase().includes(emailName), label: "Does not contain your email name" }] : []),
  ];
};

function strength(p: string) {
  let n = 0;
  if (p.length >= 12) n++;
  if (p.length >= 16) n++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) n++;
  if (/\d/.test(p)) n++;
  if (/[^\w\s]/.test(p)) n++;
  return Math.min(4, n);
}

export function PasswordStrength({ value, email = "", id, className }: { value: string; email?: string; id?: string; className?: string }) {
  const rules = pwRules(value, email);
  const score = strength(value);
  const tone = score >= 4 ? "bg-success" : score >= 3 ? "bg-cyan" : score >= 2 ? "bg-warning" : "bg-danger";
  return (
    <div id={id} className={cn("space-y-1.5", className)}>
      <div className="flex items-center gap-2">
        <div className="flex h-1.5 flex-1 gap-1" aria-hidden>
          {[0, 1, 2, 3].map((i) => <span key={i} className={cn("h-full flex-1 rounded-full transition-colors", i < score ? tone : "bg-secondary")} />)}
        </div>
        <span className="w-16 text-right text-xs text-muted-foreground">{["Weak", "Weak", "Fair", "Good", "Strong"][score]}</span>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {rules.map((r) => (
          <li key={r.label} className={cn("flex items-center gap-1", value && r.ok ? "text-success" : "text-muted-foreground")}>
            {value && r.ok ? <Check className="h-3 w-3" aria-hidden /> : <X className="h-3 w-3" aria-hidden />}
            {r.label}
          </li>
        ))}
      </ul>
      <span className="sr-only" aria-live="polite">{value ? `Password strength: ${["weak", "weak", "fair", "good", "strong"][score]}.` : ""}</span>
    </div>
  );
}

export function PasswordField({
  id,
  value,
  onChange,
  autoComplete,
  showRules,
  rulesId,
  rulesClassName,
  placeholder,
  email = "",
  invalid,
  "aria-describedby": describedBy,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  showRules?: boolean;
  rulesId?: string;
  rulesClassName?: string;
  placeholder?: string;
  email?: string;
  invalid?: boolean;
  "aria-describedby"?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="space-y-2">
      <div className="relative">
        <Input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          placeholder={placeholder}
          maxLength={128}
          required
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className="pr-11"
        />
        <button
          type="button"
          onClick={() => setShow(!show)}
          className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {showRules && <PasswordStrength id={rulesId} className={rulesClassName} value={value} email={email} />}
    </div>
  );
}
