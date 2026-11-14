import Link from "next/link";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b">
        <div className="container-page flex h-16 items-center justify-between">
          <Logo />
          <Link href="/" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
            Back to website
          </Link>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:py-14">
        <div className="w-full max-w-[26rem] space-y-6">
          <div className="flex justify-center">
            <Logo stacked href="/" />
          </div>
          {children}
          <p className="text-center text-xs leading-relaxed text-muted-foreground">
            Only test systems you own or are explicitly authorised to assess.{" "}
            <a href="mailto:zerodaysecurityservices@gmail.com" className="font-medium text-primary hover:underline">
              Contact support
            </a>
          </p>
        </div>
      </main>
      <footer className="border-t">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-xs text-muted-foreground sm:flex-row">
          <span>© {new Date().getFullYear()} ZeroDay Security Services</span>
          <div className="flex gap-4">
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
            <Link href="/docs" className="hover:text-foreground">Docs</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
