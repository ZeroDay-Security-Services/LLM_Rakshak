import Link from "next/link";
import { Mail } from "lucide-react";
import { GithubIcon } from "@/components/github-icon";
import { Logo } from "@/components/logo";

export function SiteFooter() {
  return (
    <footer className="border-t bg-card/40">
      <div className="container-page py-10 md:py-12">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-md space-y-3">
            <Logo />
            <p className="text-sm leading-relaxed text-muted-foreground">
              An open-source, evidence-aware security assessment platform for LLM applications. Created and maintained by
              Ishan Chowdhury, founder of ZeroDay Security Services.
            </p>
            <a
              href="mailto:zerodaysecurityservices@gmail.com"
              className="inline-flex items-center gap-2 text-sm font-medium text-foreground transition-colors hover:text-primary"
            >
              <Mail className="h-4 w-4" aria-hidden />
              zerodaysecurityservices@gmail.com
            </a>
          </div>

          <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm" aria-label="Footer">
            <a
              href="https://github.com/ZeroDay-Security-Services/LLM_Rakshak"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-muted-foreground transition-colors hover:text-foreground"
            >
              <GithubIcon className="h-4 w-4" />
              Source code
            </a>
            <Link href="/login" className="text-muted-foreground transition-colors hover:text-foreground">
              Sign in
            </Link>
            <Link href="/register" className="text-muted-foreground transition-colors hover:text-foreground">
              Create account
            </Link>
          </nav>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t pt-5 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} ZeroDay Security Services. Built by Ishan Chowdhury.</p>
          <p>Test only systems you own or are explicitly authorised to assess.</p>
        </div>
      </div>
    </footer>
  );
}
