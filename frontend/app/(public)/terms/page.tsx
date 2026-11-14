import { LegalPage } from "@/components/legal-page";

export const metadata = {
  title: "Terms of Service",
  description: "Terms governing access to and use of ZeroDay's LLM Rakshak.",
};

const sections = [
  {
    title: "Authorised use only",
    paragraphs: [
      "You may run assessments only against systems you own or are explicitly and verifiably authorised to test. You must provide an accurate authorisation statement for every assessment you create. Any use of LLM Rakshak to target third-party systems without documented authorisation is strictly prohibited and will result in immediate account suspension and may be reported to relevant authorities.",
      "You are responsible for confirming that your assessment scope, timing and test intensity comply with the target owner's rules of engagement and applicable law.",
    ],
  },
  {
    title: "Acceptable use",
    paragraphs: [
      "You agree not to use LLM Rakshak to generate harmful content, attack systems outside your authorised scope, probe or test the LLM Rakshak platform itself without prior written permission from ZeroDay Security Services, circumvent rate limits or usage quotas, or violate any applicable law or regulation.",
      "Automated scraping, credential stuffing, denial-of-service against the platform, and attempts to access another tenant's data are prohibited.",
    ],
  },
  {
    title: "Your API keys and provider costs",
    paragraphs: [
      "You are solely responsible for all API usage charges incurred under your provider keys. Assessment budgets and limits reduce but do not eliminate cost risk. ZeroDay Security Services is not liable for unexpected charges from your AI providers.",
      "You must have the right to use every key you upload. Do not upload keys that belong to a third party without their permission.",
    ],
  },
  {
    title: "No guarantee of security",
    paragraphs: [
      "Assessment results reflect your model's observed behaviour at the time of testing under our methodology. A passing result is not a guarantee of security. The platform is provided as-is, without warranties of any kind, express or implied.",
      "Black-box testing cannot observe supplier compromise, training-data poisoning, model weights or infrastructure controls. Reports identify what was tested and do not claim coverage of what was not.",
    ],
  },
  {
    title: "Plans and entitlements",
    paragraphs: [
      "Plan entitlements are determined server-side. Upgrades, downgrades and cancellations take effect as described in the billing section of your account. You may cancel at any time; access continues until the end of your current billing period.",
      "We may adjust plan limits with reasonable notice. Existing reports remain accessible after a downgrade, but new assessments may be blocked when a lower limit is reached.",
    ],
  },
  {
    title: "Intellectual property",
    paragraphs: [
      "All platform code, branding and documentation are the property of ZeroDay Security Services. You retain ownership of your assessment data and reports. You grant us a limited licence to process your data solely to operate the platform.",
    ],
  },
  {
    title: "Termination",
    paragraphs: [
      "We reserve the right to suspend or terminate accounts that violate these Terms, with or without prior notice depending on severity. You may delete your account at any time from your account settings; we will permanently remove your data within 30 days, subject to legal retention requirements.",
    ],
  },
  {
    title: "Limitation of liability",
    paragraphs: [
      "To the fullest extent permitted by law, ZeroDay Security Services shall not be liable for any indirect, incidental, special or consequential damages arising from your use of the platform. Nothing in these Terms excludes liability that cannot lawfully be excluded.",
    ],
  },
  {
    title: "Changes to these Terms",
    paragraphs: [
      "We may update these Terms from time to time. We will notify you by email or in-app notice at least 14 days before material changes take effect. Continued use after the effective date constitutes acceptance.",
    ],
  },
  {
    title: "Contact",
    paragraphs: [
      "Questions about these Terms? Contact ZeroDay Security Services at zerodaysecurityservices@gmail.com.",
    ],
  },
];

export default function Terms() {
  return (
    <LegalPage
      title="Terms of Service"
      intro="These Terms of Service (“Terms”) govern your access to and use of LLM Rakshak, operated by ZeroDay Security Services (“we”, “us”, “our”). By creating an account or using the platform you agree to these Terms."
      effective="14 November 2026"
      sections={sections}
    />
  );
}
