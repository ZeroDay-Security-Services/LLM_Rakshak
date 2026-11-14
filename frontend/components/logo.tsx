import Link from "next/link";
import Image from "next/image";

type LogoProps = {
  href?: string;
  compact?: boolean;
  stacked?: boolean;
  className?: string;
};

/**
 * Renders the supplied ZeroDay Security Services logo. The same image is used
 * in the web UI, the HTML report and the PDF report — no generated substitutes.
 */
export function Logo({ href = "/", compact, stacked, className }: LogoProps) {
  const imageSize = stacked ? "h-16 w-16" : "h-9 w-9";
  return (
    <Link
      href={href}
      className={`flex min-w-0 items-center gap-2.5 font-semibold tracking-tight ${stacked ? "flex-col gap-3 text-center" : ""} ${className ?? ""}`}
      aria-label="ZeroDay Security Services — LLM Rakshak home"
    >
      <span className={`${imageSize} block shrink-0 overflow-hidden rounded-lg border border-white/10 bg-black`}>
        <Image
          src="/logo.jpg"
          alt="ZeroDay Security Services"
          width={1024}
          height={1024}
          priority
          unoptimized
          className="h-full w-full object-cover"
        />
      </span>
      {!compact && (
        <span className={stacked ? "text-sm font-semibold text-foreground" : "hidden truncate text-[0.9375rem] font-semibold sm:inline"}>
          ZeroDay&apos;s <span className="text-primary">LLM Rakshak</span>
        </span>
      )}
    </Link>
  );
}
