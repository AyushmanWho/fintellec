import { PageTransitionLink } from "../motion/CinematicMotion";

const terms = [
  {
    title: "An educational experience",
    body: "Fintellec is an interactive preview for exploring everyday financial choices. It is not a bank, lender, investment adviser, or payment service. You cannot make purchases, apply for credit, or transfer money through this preview.",
  },
  {
    title: "Illustrations, not recommendations",
    body: "Simulator results use simplified assumptions and the values you enter. They are illustrative, not forecasts, quotes, or financial, investment, tax, or legal advice. Actual borrowing costs, fees, taxes, and outcomes may differ. Verify information independently before making a financial commitment.",
  },
  {
    title: "Use the preview responsibly",
    body: "Use hypothetical values rather than account numbers, payment details, passwords, or other sensitive information. Do not attempt to disrupt the website, access systems without permission, or use the preview for unlawful purposes.",
  },
  {
    title: "Availability and changes",
    body: "This prototype may change and may be temporarily unavailable. Simulator inputs are not saved as an account or financial record. Keep your own records outside this website if you need to retain a comparison.",
  },
  {
    title: "Before public launch",
    body: "The service operator’s legal identity, contact details, applicable jurisdiction, and final service terms have not been supplied for this preview. These details and the final terms require confirmation and legal review before public release.",
  },
];

const privacy = [
  {
    title: "Information in the simulator",
    body: "The current simulator holds the values you enter in the page’s browser memory. Its calculation code does not send those values to an application backend or save them to an account. Values reset when the experience is reloaded. Please use hypothetical figures and avoid entering sensitive personal information.",
  },
  {
    title: "Browser storage",
    body: "The site uses session storage to remember whether the introductory animation has played. This is a presentation preference, not a financial record. You can remove it through your browser’s site-data settings. Blocking this storage may cause the introduction to play again.",
  },
  {
    title: "Resources loaded from other services",
    body: "This preview loads typography from Google Fonts. Those requests expose ordinary connection information, such as your IP address and browser headers, to Google. Its privacy practices apply. The studio lighting resource for the 3D coin is bundled with this website rather than requested from an external asset host.",
  },
  {
    title: "Hosting and account features",
    body: "The hosting or preview platform may process technical request and diagnostic information under its own policies. This preview has no connected account registration, login, payment processing, or financial-data integration. This notice does not claim that the hosting platform collects no technical data.",
  },
  {
    title: "Before public launch",
    body: "A final privacy policy must identify the service operator, a privacy contact, hosting and resource providers, retention periods, and the rights applicable to users. Those operator-specific details have not been supplied and must be confirmed before public release.",
  },
];

export function LegalPage({ kind }: { kind: "terms" | "privacy" }) {
  const isTerms = kind === "terms";
  const sections = isTerms ? terms : privacy;
  return (
    <main className="legal-page">
      <header className="legal-header">
        <p className="section-kicker">Fintellec / Website information</p>
        <h1>{isTerms ? "Terms of Service" : "Privacy Policy"}</h1>
        <p>
          {isTerms
            ? "A clear understanding of what this experience offers."
            : "A plain-language look at how this preview handles information."}
        </p>
      </header>
      <div className="legal-layout">
        <aside className="legal-notice">
          <span className="section-kicker">Preview notice</span>
          <p>
            This document describes the current prototype. It is not a finalized, operator-approved
            legal policy.
          </p>
          <PageTransitionLink href={isTerms ? "/privacy" : "/terms"}>
            {isTerms ? "Read the Privacy Policy" : "Read the Terms of Service"}
          </PageTransitionLink>
        </aside>
        <div className="legal-sections">
          {sections.map((section, index) => (
            <section key={section.title}>
              <span className="legal-section-number">0{index + 1}</span>
              <div>
                <h2>{section.title}</h2>
                <p>{section.body}</p>
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}

export function TermsPage() {
  return <LegalPage kind="terms" />;
}

export function PrivacyPage() {
  return <LegalPage kind="privacy" />;
}
