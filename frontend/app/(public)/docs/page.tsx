import DocsClient from "./docs-client";

export const metadata = {
  title: "Documentation",
  description: "Methodology, scoring, provider setup, security controls and API conventions for ZeroDay's LLM Rakshak.",
};

export default function Docs() {
  return (
    <main id="main-content">
      <DocsClient />
    </main>
  );
}
