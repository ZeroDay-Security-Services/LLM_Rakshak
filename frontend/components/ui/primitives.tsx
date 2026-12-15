"use client";
import * as React from "react";
import * as DialogP from "@radix-ui/react-dialog";
import * as TabsP from "@radix-ui/react-tabs";
import * as SwitchP from "@radix-ui/react-switch";
import * as LabelP from "@radix-ui/react-label";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-[background-color,border-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
        secondary: "bg-secondary text-secondary-foreground hover:bg-accent",
        outline: "border border-input bg-transparent hover:bg-accent",
        ghost: "hover:bg-accent",
        destructive: "bg-danger text-white hover:bg-danger/90",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: { default: "h-11 px-4", sm: "h-9 px-3 text-[0.8125rem]", lg: "h-12 px-6 text-base", icon: "h-10 w-10" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, loading, children, disabled, ...p }, ref) => {
    const C: any = asChild ? Slot : "button";
    return (
      <C ref={ref} className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} aria-busy={loading || undefined} {...p}>
        {asChild ? children : <>{loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}{children}</>}
      </C>
    );
  },
);
Button.displayName = "Button";

export const Card = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("panel rounded-xl text-card-foreground", className)} {...p} />
);
export const CardHeader = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn("flex flex-col gap-1.5 p-5 pb-3 sm:p-6 sm:pb-3", className)} {...p} />;
export const CardTitle = ({ className, ...p }: React.HTMLAttributes<HTMLHeadingElement>) => <h3 className={cn("text-base font-semibold tracking-tight", className)} {...p} />;
export const CardDescription = ({ className, ...p }: React.HTMLAttributes<HTMLParagraphElement>) => <p className={cn("text-sm leading-relaxed text-muted-foreground", className)} {...p} />;
export const CardContent = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn("p-5 pt-2 sm:p-6 sm:pt-2", className)} {...p} />;
export const CardFooter = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn("flex items-center gap-3 border-t px-5 py-4 sm:px-6", className)} {...p} />;

// One control surface for every text-like field: same height, radius, padding,
// border, focus ring and invalid state. NumericField and PasswordField reuse it.
const controlBase =
  "flex w-full min-w-0 rounded-lg border border-input bg-background/60 px-3 text-base text-foreground shadow-sm transition-colors placeholder:text-muted-foreground/70 hover:border-border focus-visible:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 read-only:opacity-80 aria-[invalid=true]:border-danger";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} className={cn(controlBase, "h-11 py-2", className)} {...p} />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => (
  <textarea ref={ref} className={cn(controlBase, "min-h-[104px] py-2.5 leading-[1.5]", className)} {...p} />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => (
  <select ref={ref} className={cn(controlBase, "select-chevron h-11 cursor-pointer appearance-none bg-card py-2 pr-10", className)} {...p} />
));
Select.displayName = "Select";

export const FileInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input
    ref={ref}
    type="file"
    className={cn(
      "flex w-full min-w-0 cursor-pointer rounded-lg border border-input bg-background/60 text-sm text-muted-foreground shadow-sm transition-colors file:mr-3 file:h-11 file:cursor-pointer file:rounded-l-lg file:border-0 file:border-r file:border-input file:bg-secondary file:px-4 file:text-sm file:font-medium file:text-foreground hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-danger",
      className,
    )}
    {...p}
  />
));
FileInput.displayName = "FileInput";

export const Label = ({ className, ...p }: React.ComponentProps<typeof LabelP.Root>) => (
  <LabelP.Root className={cn("text-sm font-medium text-foreground", className)} {...p} />
);

export function Field({ label, hint, error, htmlFor, action, required, suffix, children }: { label: string; hint?: string; error?: string; htmlFor?: string; action?: React.ReactNode; required?: boolean; suffix?: React.ReactNode; children: React.ReactNode }) {
  const autoId = React.useId();
  const id = htmlFor ?? autoId;
  let child = children;
  let isRequired = required;
  if (React.isValidElement(children)) {
    const props: any = children.props;
    if (props.required) isRequired = true;
    const describedBy = [error ? `${id}-error` : hint ? `${id}-hint` : null, props["aria-describedby"]].filter(Boolean).join(" ") || undefined;
    child = React.cloneElement(children as React.ReactElement<any>, {
      id: props.id ?? id,
      "aria-describedby": describedBy,
      "aria-invalid": error ? true : props["aria-invalid"],
    });
  }
  return (
    <div className="min-w-0 space-y-2">
      <div className="flex min-h-[21px] items-center justify-between gap-2">
        <Label htmlFor={htmlFor ?? id} className="leading-none">
          {label}
          {isRequired && <span aria-hidden className="ml-0.5 text-danger">*</span>}
          {isRequired && <span className="sr-only"> (required)</span>}
        </Label>
        {action}
      </div>
      {suffix ? (
        <div className="relative">
          {child}
          <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] leading-none text-muted-foreground">
            {suffix}
          </span>
        </div>
      ) : (
        child
      )}
      {hint && !error && <p id={`${id}-hint`} className="line-clamp-2 min-h-[39px] text-[13px] leading-[1.5] text-muted-foreground">{hint}</p>}
      {error && <p id={`${id}-error`} className="min-h-[39px] text-[13px] font-medium leading-[1.5] text-danger" role="alert">{error}</p>}
    </div>
  );
}

export const Switch = ({ className, ...p }: React.ComponentProps<typeof SwitchP.Root>) => (
  <SwitchP.Root
    className={cn(
      "peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background data-[state=checked]:bg-primary data-[state=unchecked]:bg-input",
      className,
    )}
    {...p}
  >
    <SwitchP.Thumb className="pointer-events-none block h-5 w-5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0" />
  </SwitchP.Root>
);

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn("animate-pulse rounded-lg bg-accent/60", className)} />;

export const Tabs = TabsP.Root;
export const TabsList = ({ className, ...p }: React.ComponentProps<typeof TabsP.List>) => (
  <TabsP.List className={cn("inline-flex h-10 max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-muted p-1 no-scrollbar", className)} {...p} />
);
export const TabsTrigger = ({ className, ...p }: React.ComponentProps<typeof TabsP.Trigger>) => (
  <TabsP.Trigger
    className={cn(
      "inline-flex items-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm",
      className,
    )}
    {...p}
  />
);
export const TabsContent = ({ className, ...p }: React.ComponentProps<typeof TabsP.Content>) => <TabsP.Content className={cn("mt-4 focus-visible:outline-none", className)} {...p} />;

export const Dialog = DialogP.Root;
export function DialogContent({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <DialogP.Portal>
      <DialogP.Overlay className="fixed inset-0 z-50 bg-black/75 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
      <DialogP.Content
        className={cn(
          "panel fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl p-6 shadow-lg data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          className,
        )}
      >
        <DialogP.Title className="text-lg font-semibold">{title}</DialogP.Title>
        <DialogP.Description className={cn("mt-1 text-sm leading-relaxed text-muted-foreground", !description && "sr-only")}>{description ?? title}</DialogP.Description>
        <div className="mt-5">{children}</div>
        <DialogP.Close className="absolute right-4 top-4 rounded-md p-1 opacity-70 transition-opacity hover:bg-accent hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring" aria-label="Close">
          <X className="h-4 w-4" />
        </DialogP.Close>
      </DialogP.Content>
    </DialogP.Portal>
  );
}
export const DialogTrigger = DialogP.Trigger;
export const DialogClose = DialogP.Close;

export const Table = ({ className, ...p }: React.HTMLAttributes<HTMLTableElement>) => (
  <div className="w-full overflow-x-auto">
    <table className={cn("w-full min-w-[640px] border-collapse text-sm", className)} {...p} />
  </div>
);
export const Th = ({ className, ...p }: React.ThHTMLAttributes<HTMLTableCellElement>) => (
  <th className={cn("h-10 whitespace-nowrap px-3 text-left align-middle text-xs font-semibold uppercase tracking-wide text-muted-foreground", className)} {...p} />
);
export const Td = ({ className, ...p }: React.TdHTMLAttributes<HTMLTableCellElement>) => <td className={cn("px-3 py-3 align-middle", className)} {...p} />;
export const Tr = ({ className, ...p }: React.HTMLAttributes<HTMLTableRowElement>) => <tr className={cn("border-b transition-colors last:border-0 hover:bg-accent/40", className)} {...p} />;

export function Progress({ value, className, color, label }: { value: number; className?: string; color?: string; label?: string }) {
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-secondary", className)} role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
    </div>
  );
}

const badgeVariants = cva("inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium", {
  variants: {
    variant: {
      default: "border-border bg-muted text-muted-foreground",
      primary: "border-primary/30 bg-primary/10 text-primary",
      success: "border-success/30 bg-success/10 text-success",
      warning: "border-warning/30 bg-warning/10 text-warning",
      danger: "border-danger/30 bg-danger/10 text-danger",
      info: "border-cyan/30 bg-cyan/10 text-cyan",
      outline: "border-border bg-transparent text-foreground",
    },
  },
  defaultVariants: { variant: "default" },
});
export function Badge({ className, variant, ...p }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...p} />;
}

export function Separator({ className }: { className?: string }) {
  return <div role="separator" className={cn("h-px w-full bg-border", className)} />;
}
