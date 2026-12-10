import Link from "next/link";
import { cn } from "@/lib/utils";

const modes = [
  { href: "/login", label: "Sign in" },
  { href: "/register", label: "Create account" },
] as const;

/**
 * Segmented account-access switch. Rendered as navigation links so both modes
 * stay shareable, keyboard reachable and usable without JavaScript.
 */
export function AuthModeSwitch({ mode }: { mode: "login" | "register" }) {
  return (
    <nav aria-label="Account access" className="grid grid-cols-2 gap-1 rounded-lg border border-border/80 bg-secondary/50 p-1">
      {modes.map((item) => {
        const active = item.href === `/${mode}`;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-8 items-center justify-center rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              active
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
