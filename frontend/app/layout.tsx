import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Toaster } from "sonner";
import "./globals.css";

// A per-request CSP nonce requires server rendering. Static HTML would carry a
// nonce in the header but not in its prebuilt inline scripts.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3100"),
  title: { default: "ZeroDay's LLM Rakshak — AI security assessment", template: "%s · ZeroDay's LLM Rakshak" },
  description: "Expose AI vulnerabilities before attackers do. Evidence-aware prompt-injection, jailbreak, leakage, tool-call and agentic security assessments with defensible reporting.",
  applicationName: "ZeroDay's LLM Rakshak",
  authors: [{ name: "ZeroDay Security Services" }],
  icons: { icon: [{ url: "/logo.jpg", type: "image/jpeg" }], apple: "/logo.jpg" },
  openGraph: {
    title: "ZeroDay's LLM Rakshak",
    description: "Expose AI vulnerabilities before attackers do.",
    siteName: "ZeroDay Security Services",
    images: [{ url: "/logo.jpg", width: 1024, height: 1024, alt: "ZeroDay Security Services" }],
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#080d15" },
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <body className="min-h-screen font-sans">
        {children}
        <Toaster
          theme="dark"
          position="bottom-right"
          richColors
          closeButton
          toastOptions={{
            classNames: {
              toast: "border border-border bg-card text-card-foreground shadow-lg",
              description: "text-muted-foreground",
              actionButton: "bg-primary text-primary-foreground",
              cancelButton: "bg-secondary text-secondary-foreground",
            },
          }}
        />
      </body>
    </html>
  );
}
