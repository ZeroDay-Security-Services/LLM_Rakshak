import { LegalPage } from "@/components/legal-page";

export const metadata = {
  title: "Privacy Policy",
  description: "How ZeroDay Security Services collects, uses, stores and deletes data for ZeroDay's LLM Rakshak.",
};

const sections = [
  {
    title: "Data we collect",
    paragraphs: [
      "We collect account information (name, email address, organisation name), authentication metadata (IP address, device type, browser user-agent and login timestamps), assessment configuration you create, redacted test evidence and findings, generated reports, and aggregate usage metrics. We do not collect payment card data directly — payments are handled by our billing provider.",
      "Assessment transcripts may contain content you submit to the target model. You control what is sent, and the platform redacts credentials and personally identifiable information before storing evidence.",
    ],
  },
  {
    title: "Provider API keys",
    paragraphs: [
      "API keys you add are encrypted at rest using rotating Fernet keys, are never returned or logged in plaintext by our API, and can be replaced or permanently deleted by you at any time. We do not share your keys with third parties, and provider calls are made directly from the platform using the key you supplied.",
    ],
  },
  {
    title: "Evidence and redaction",
    paragraphs: [
      "LLM responses captured during assessments are automatically scanned and redacted for credentials and personally identifiable information before storage. LLM Rakshak plants harmless synthetic canary tokens for leak detection; your real production secrets are not required and should not be entered into the platform.",
      "Redaction is defence in depth, not a guarantee. Do not send regulated data, production credentials or sensitive personal data to a target during an assessment.",
    ],
  },
  {
    title: "AI-assisted analysis",
    paragraphs: [
      "If you enable optional AI-assisted finding analysis, redacted test transcripts are sent to your configured AI provider (for example Anthropic Claude or Google Gemini) using your own API key. We do not store these transcripts beyond what is already saved as part of your assessment findings, and the reviewer cannot override deterministic evidence.",
    ],
  },
  {
    title: "Data retention and deletion",
    paragraphs: [
      "Login history is retained for 180 days. Notifications are retained for 90 days. You may delete assessments, findings, reports and credentials at any time from within the platform. Deleting your account permanently removes your profile and associated data within 30 days, except where we must retain records for legal or security purposes.",
      "Backups may retain deleted data for a short rolling window before they are overwritten. Audit records are retained to preserve the integrity of the tamper-evident log.",
    ],
  },
  {
    title: "Cookies and sessions",
    paragraphs: [
      "We use HTTP-only, secure cookies to manage authenticated sessions and a non-HTTP-only CSRF cookie to protect state-changing requests. We do not use third-party advertising cookies or tracking pixels. Session cookies are cleared when you sign out or when your session expires.",
    ],
  },
  {
    title: "Data sharing",
    paragraphs: [
      "We do not sell, rent or trade your personal data. We may share data with sub-processors necessary to operate the platform (for example cloud hosting and email delivery) under strict data processing agreements. We will disclose data to law enforcement only when required by law and, where permitted, will notify you.",
    ],
  },
  {
    title: "Security",
    paragraphs: [
      "We use Argon2id password hashing, TLS in transit, field-level encryption for sensitive credentials, tenant-scoped database queries and a tamper-evident audit log. Our infrastructure is hosted on reputable cloud providers with SOC 2 Type II certification. No system is perfectly secure; report suspected issues to the contact address below.",
    ],
  },
  {
    title: "Your rights",
    paragraphs: [
      "You have the right to access, correct, export or delete your personal data. To exercise these rights, contact us at the address below. We will respond within 30 days. If you are in a jurisdiction with additional rights, those rights apply in addition to this policy.",
    ],
  },
  {
    title: "Contact",
    paragraphs: [
      "For privacy enquiries, contact ZeroDay Security Services at zerodaysecurityservices@gmail.com. We take privacy concerns seriously and will work with you to resolve any issue.",
    ],
  },
];

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="ZeroDay Security Services (“we”, “us”, “our”) operates LLM Rakshak, an AI security assessment platform. This policy describes what data we collect, how we use it, and your rights regarding that data. By using LLM Rakshak you agree to this policy."
      effective="14 November 2026"
      sections={sections}
    />
  );
}
