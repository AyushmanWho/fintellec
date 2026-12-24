import { PageTransitionLink } from "../motion/CinematicMotion";
import { FINTELLEC_TERMS_CLAUSES, TERMS_METADATA } from "../lib/appShowcaseData";

const privacy = [
  {
    title: "Information you enter",
    body: "Simulations, monthly pools, and entries you log on Fintellec can be explored locally in your browser or synced cleanly when you choose to sign in with Google.",
  },
  {
    title: "Browser storage",
    body: "The site uses session storage to remember introductory animation preferences and local storage to preserve your working student ledger between refreshes.",
  },
  {
    title: "Resources loaded from other services",
    body: "Typography loads cleanly via standard stylesheets, while interactive 3D studio assets and mobile app previews are bundled locally with Fintellec.",
  },
  {
    title: "Cloud account features",
    body: "When you sign in with Google, Fintellec stores only your ledger, goal vaults, and budget preferences inside your isolated Firebase workspace—no bank passwords are ever requested.",
  },
  {
    title: "Questions & data requests",
    body: `For privacy questions or account data inquiries, contact ${TERMS_METADATA.supportEmail}.`,
  },
];

export function LegalPage({ kind }: { kind: "terms" | "privacy" }) {
  const isTerms = kind === "terms";
  const sections = isTerms ? FINTELLEC_TERMS_CLAUSES : privacy;
  return (
    <main className="legal-page" id="main-content">
      <header className="legal-header">
        <p className="section-kicker">
          {isTerms
            ? `Effective: ${TERMS_METADATA.effectiveDate} · ${TERMS_METADATA.operatorName}`
            : `${TERMS_METADATA.operatorName} · Privacy Information`}
        </p>
        <h1>{isTerms ? "Terms & Conditions" : "Privacy Policy"}</h1>
        <p>
          {isTerms
            ? "Eligibility, security rules, and service scope governing the Fintellec Financial Decision Intelligence Network."
            : "A plain-language overview of how Fintellec handles your simulation inputs and optional cloud workspace."}
        </p>
      </header>
      <div className="legal-layout">
        <aside className="legal-notice">
          <span className="section-kicker">
            {isTerms ? "Document details" : "Data handling"}
          </span>
          <p>
            {isTerms ? (
              <>
                Effective <strong>{TERMS_METADATA.effectiveDate}</strong>. Governed by the{" "}
                {TERMS_METADATA.jurisdiction}. Questions? Contact{" "}
                <a href={`mailto:${TERMS_METADATA.supportEmail}`} className="underline">
                  {TERMS_METADATA.supportEmail}
                </a>
                .
              </>
            ) : (
              <>
                No bank credentials or payment passwords are ever requested. Inquiries:{" "}
                <a href={`mailto:${TERMS_METADATA.supportEmail}`} className="underline">
                  {TERMS_METADATA.supportEmail}
                </a>
                .
              </>
            )}
          </p>
          <PageTransitionLink href={isTerms ? "/privacy" : "/terms"}>
            {isTerms ? "Read the Privacy Policy" : "Read the Terms & Conditions"}
          </PageTransitionLink>
        </aside>
        <div className="legal-sections">
          {sections.map((section, index) => (
            <section key={section.title}>
              <span className="legal-section-number">
                {String(index + 1).padStart(2, "0")}
              </span>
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
