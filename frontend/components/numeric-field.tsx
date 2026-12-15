"use client";
import * as React from "react";
import { Field, Input } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

const fmt = (n: number) => n.toLocaleString("en-US");

function clean(value: string, decimal: boolean): string {
  if (decimal) {
    // Keep digits and one decimal point. Strip everything else (spaces, e, +, -).
    const kept = String(value ?? "").replace(/[^\d.]/g, "");
    const [head, ...rest] = kept.split(".");
    return rest.length ? `${head}.${rest.join("").slice(0, 3)}` : head;
  }
  // Digits only. Pasting "1e5" gives "15", pasting "-40" gives "40".
  return String(value ?? "").replace(/[^\d]/g, "");
}

function parse(value: string): number | null {
  if (value === "" || value === ".") return null;
  const trimmed = value.endsWith(".") ? value.slice(0, -1) : value;
  if (trimmed === "") return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export type NumericFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Alias used by existing state helpers. */
  onValueChange?: (value: string) => void;
  helper?: string;
  hint?: string;
  unit?: string;
  min: number;
  max: number;
  step?: number;
  /** Allow decimals (for example temperature). Integers are the default. */
  decimal?: boolean;
  /** Empty input is allowed (optional field). Required fields never accept empty or 0. */
  optional?: boolean;
  error?: string;
  warning?: string;
  id?: string;
  name?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  "aria-describedby"?: string;
};

/**
 * One numeric input for the whole app.
 * - type=text + inputMode: no browser spinner arrows.
 * - digits only while typing and pasting ("1e5" becomes "15").
 * - clamps to [min, max] on blur.
 * - shows an inline range error; empty and out-of-range values are never valid.
 */
export const NumericField = React.forwardRef<HTMLInputElement, NumericFieldProps>(function NumericField(
  {
    label,
    value,
    onChange,
    onValueChange,
    helper,
    hint,
    unit,
    min,
    max,
    step: _step = 1,
    decimal = false,
    optional = false,
    error,
    warning,
    id,
    name,
    placeholder,
    disabled,
    required,
    className,
    "aria-describedby": describedBy,
  },
  ref,
) {
  const autoId = React.useId();
  const inputId = id ?? autoId;
  const emit = onValueChange ?? onChange;
  const text = clean(value ?? "", decimal);
  const n = parse(text);
  const empty = text === "";
  const outOfRange = !empty && (n === null || n < min || n > max);
  const invalid = error ? true : outOfRange || (!optional && empty);
  const range = `Enter a value from ${fmt(min)} to ${fmt(max)}`;
  const rangeError = !error && (outOfRange || (!optional && empty)) ? range : undefined;
  const shownError = error ?? rangeError;

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    emit(clean(e.target.value, decimal));
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const raw = clean(e.target.value, decimal);
    const current = parse(raw);
    if (current === null) return; // keep empty; the field stays invalid with an error
    if (current < min) emit(String(min));
    else if (current > max) emit(String(max));
    else if (!decimal) emit(String(Math.trunc(current)));
    else emit(String(current));
  };

  return (
    <div className={cn("min-w-0", className)}>
      <Field
        label={label}
        htmlFor={inputId}
        hint={hint ?? helper}
        error={shownError}
        required={required ?? !optional}
        suffix={unit}
      >
        <Input
          ref={ref}
          id={inputId}
          name={name}
          type="text"
          inputMode={decimal ? "decimal" : "numeric"}
          pattern={decimal ? "[0-9]*[.,]?[0-9]*" : "[0-9]*"}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={text}
          onChange={handleInput}
          onBlur={handleBlur}
          placeholder={placeholder}
          disabled={disabled}
          required={required ?? !optional}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          aria-valuemin={min}
          aria-valuemax={max}
          className={unit ? "pr-20" : undefined}
        />
      </Field>
      {warning && !shownError && (
        <p role="status" className="mt-1 text-[13px] font-medium leading-[1.5] text-warning">
          {warning}
        </p>
      )}
    </div>
  );
});
