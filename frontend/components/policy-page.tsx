"use client";

import Link from "next/link";

type PolicySection = {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
};

type PolicyDocument = {
  eyebrow: string;
  title: string;
  intro: string;
  sections: PolicySection[];
};

const documents: Record<string, PolicyDocument> = {
  terms: {
    eyebrow: "WORKBIT POLICIES",
    title: "Terms of Service",
    intro:
      "These Terms explain the rules for using WorkBit accounts, packages, wallets, and withdrawals. Please read them before creating an account or using the service.",
    sections: [
      {
        heading: "1. Who operates WorkBit",
        paragraphs: [
          "WorkBit is operated under the name WorkBit Ltd, USA (\"WorkBit\", \"we\", \"us\", or \"our\"). These Terms apply to the WorkBit website, account features, wallet, and package catalog.",
        ],
      },
      {
        heading: "2. Your account",
        paragraphs: [
          "Provide accurate registration information, keep your sign-in details secure, and use only an account that belongs to you. Email verification and an active account are required for account and withdrawal features. You are responsible for activity carried out through your account.",
          "You must be at least 18 years old, or the age of majority where you live if it is higher, to use WorkBit. Do not create an account if you are not legally eligible to participate.",
        ],
      },
      {
        heading: "3. Packages and access",
        paragraphs: [
          "WorkBit's package catalog displays each package's current price and access duration. Choose a package, pay its displayed BDT amount through the listed bKash or Nagad account, and submit the transaction reference. Package access starts after administrator approval. A renewal made before the current package expires extends from its existing expiry date; otherwise, the new term starts when the purchase is approved.",
          "Package details describe the access currently available through WorkBit. Buying a package does not guarantee earnings or a financial return. Package catalog and prices may change. Review the purchase screen before paying.",
        ],
      },
      {
        heading: "4. Wallet, deposits, and payments",
        paragraphs: [
          "Package payments are made only for a selected package; standalone wallet deposits and wallet-funded package purchases are not available. The BDT amount and USD/BDT exchange rate are fixed on your payment request so the administrator can verify the amount you were asked to send. Keep your transaction reference until the request is reviewed.",
        ],
      },
      {
        heading: "5. Wallet rewards",
        paragraphs: [
          "WorkBit has removed its external advertising, affiliate-store, and offer-provider integrations. No new provider-based rewards can be earned through those services.",
          "Reward and wallet transactions recorded before the integrations were removed remain in account history and may be retained for accounting, support, or audit purposes. This change does not erase or alter historical transaction records.",
        ],
      },
      {
        heading: "6. Fair use and prohibited activity",
        bullets: [
          "Use only an account that belongs to you and provide accurate account and payment information.",
          "Do not use bots, multiple accounts, identity spoofing, or other methods to manipulate WorkBit or its account, payment, and verification processes.",
          "Do not interfere with WorkBit, another user's account, or payment and verification processes.",
        ],
        paragraphs: [
          "We may investigate suspicious activity, pause a transaction while reviewing it, and restrict or close accounts when we reasonably identify fraud, abuse, or a material breach of these Terms.",
        ],
      },
      {
        heading: "7. Withdrawals",
        paragraphs: [
          "Withdrawals are available only from withdrawable earning balance, not deposit balance. Requests are subject to account verification, the minimum and methods shown in the app, administrator review, and the Withdrawal Policy. Current manual payout methods and exchange rates may change.",
        ],
      },
      {
        heading: "8. Third-party services",
        paragraphs: [
          "Payment, email, hosting, and storage services may be provided by third parties and are subject to their own terms and privacy notices. WorkBit cannot guarantee a third party's availability or processing time. Your use of a third-party service is also governed by its terms.",
        ],
      },
      {
        heading: "9. Service availability and changes",
        paragraphs: [
          "We may update, suspend, or discontinue parts of the service or package catalog. We will make reasonable efforts to communicate material changes when appropriate. Changes do not alter transaction snapshots already recorded in your account.",
        ],
      },
      {
        heading: "10. Disclaimers and liability",
        paragraphs: [
          "WorkBit is provided subject to applicable law and may be unavailable or interrupted. Nothing in these Terms excludes rights or remedies that cannot lawfully be excluded. To the extent permitted by applicable law, WorkBit is not liable for indirect or consequential loss arising from use of the service or a third-party provider.",
        ],
      },
      {
        heading: "11. Applicable law and contact",
        paragraphs: [
          "These Terms are intended to operate consistently with applicable United States law and any mandatory consumer protections that apply where you live. WorkBit Ltd, USA is the named operator. For account or policy questions, use the support contact provided by WorkBit in your account communications.",
        ],
      },
      {
        heading: "12. Updates to these Terms",
        paragraphs: [
          "We may revise these Terms as the service changes. The updated version and its effective date will be published on this page. Continued use after an update takes effect means you accept the revised Terms, to the extent permitted by law.",
        ],
      },
    ],
  },
  privacy: {
    eyebrow: "WORKBIT POLICIES",
    title: "Privacy Policy",
    intro:
      "Effective November 13, 2026. This Policy describes how WorkBit Ltd, USA handles information when you use WorkBit.",
    sections: [
      {
        heading: "1. Who we are",
        paragraphs: [
          "WorkBit Ltd, USA (\"WorkBit\", \"we\", \"us\", or \"our\") operates the WorkBit website and account service. WorkBit determines how information collected through its Service is used. Privacy contact / Data Protection Officer: workbitbd@gmail.com. You may also submit a request through WorkBit Support.",
          "This Policy covers information WorkBit handles. Payment, email, hosting, and storage service providers may handle information under their own privacy notices as needed to provide their services.",
        ],
      },
      {
        heading: "2. Information we collect and its sources",
        bullets: [
          "Account identifiers and contact details: name, email, country, optional phone number, account ID, referral details, account status, verification records, and password hash.",
          "Optional profile details, such as avatar and time zone.",
          "Wallet and transaction records: package and payment references, deposits, rewards, balances, withdrawal requests, payout method and destination, transaction history, and review notes. Saved mobile-banking payout destinations are encrypted for storage and masked in user-facing records.",
          "Historical reward information: previously recorded reward, transaction, validation, and reversal status and related identifiers, retained as part of wallet and audit history.",
          "Technical and usage data: IP address and browser/device details in requests, pages visited, and timestamps. First-party analytics uses a random browser identifier stored in local storage; the server records keyed hashes of that identifier and request IP, plus page and event data. Failed sign-in records use a masked email and keyed IP hash.",
          "Support and appeal information: support tickets, messages, and account-appeal statements.",
        ],
        paragraphs: [
          "We receive account and profile information mainly from you and technical data from your browser and use of the Service. Historical transaction information may remain in wallet and audit records. WorkBit does not request date of birth or identity documents as part of ordinary account registration.",
        ],
      },
      {
        heading: "3. How and why we use information",
        bullets: [
          "Create and secure accounts; provide wallet, package, support, and withdrawal features; and communicate service updates.",
          "Verify email and payment transactions, maintain wallet and historical transaction records, and process support requests.",
          "Prevent abuse, maintain service analytics, resolve disputes, and comply with legal obligations.",
          "Where European data-protection law applies, rely on contract to provide requested services; legitimate interests for security, abuse prevention, reliability, and aggregate usage analytics; legal obligations where applicable; and consent where the law requires it. Consent may be withdrawn for future processing based on that consent.",
        ],
      },
      {
        heading: "4. Service providers and other disclosures",
        paragraphs: [
          "WorkBit may disclose information to service providers that host or secure the Service, deliver transactional email, store profile images, or support package payments and payouts. We may also disclose information when required by law, to protect users and the Service, or as part of a business reorganization or transfer.",
          "WorkBit has removed external advertising and offer-provider integrations. It does not load third-party ad placements or offerwalls as part of the current service.",
        ],
      },
      {
        heading: "5. Cookies and local storage",
        paragraphs: [
          "WorkBit uses an essential session cookie to keep you signed in. WorkBit also stores a random identifier in browser local storage for first-party page-usage analytics; the server stores a keyed hash rather than the raw visitor identifier. Browser controls can limit some storage, but this may affect sign-in or analytics.",
        ],
      },
      {
        heading: "6. Retention and security",
        paragraphs: [
          "We keep information only as long as reasonably necessary to provide the Service, maintain financial and transaction records, resolve disputes, prevent abuse, and meet legal obligations. First-party analytics and selected sign-in/fraud signals are retained for up to 90 days under applicable event-processing jobs. Wallet, payment, withdrawal, and audit records may be kept longer where needed for accounting, legal, security, or dispute-resolution purposes.",
          "WorkBit uses safeguards intended to protect information, including password hashing, keyed one-way identifiers for selected security and analytics records, and encryption for saved payout destinations. No internet transmission or storage method can be guaranteed completely secure.",
        ],
      },
      {
        heading: "7. International processing",
        paragraphs: [
          "WorkBit is identified as a USA-based operator. Information may be processed in the United States and other countries where WorkBit or its service providers operate. Where data-protection law restricts an international transfer, WorkBit will use a transfer mechanism required by that law. You may contact WorkBit for information about safeguards applicable to a particular transfer.",
        ],
      },
      {
        heading: "8. EEA, UK, and similar privacy rights",
        paragraphs: [
          "Where GDPR or similar law applies, you may have the right to receive information about processing and access your data; correct inaccurate data; request erasure or restriction in certain circumstances; receive certain data in a portable format; object to processing based on legitimate interests, including direct marketing; withdraw consent where processing is based on consent; and complain to your local data-protection supervisory authority.",
          "WorkBit may use rules and risk signals to identify activity for review. A shared IP address alone does not automatically ban an account; account restrictions require an authorized review decision. Where a decision with significant effects is made solely by automated means, you may have rights to request human involvement or challenge it under applicable law.",
        ],
      },
      {
        heading: "9. California privacy rights",
        paragraphs: [
          "If the California Consumer Privacy Act, as amended, applies to WorkBit and to you, you may have the right to know/access personal information collected, disclosed, or sold; request deletion or correction; opt out of sale or sharing where applicable; limit certain uses or disclosures of sensitive personal information; and receive equal treatment for exercising your rights. Exceptions may apply.",
          "Categories WorkBit may collect include identifiers and contact details; account and financial records; commercial and transaction information; internet or device activity; country or other location-related information; and inferences or risk signals used for account security. Sources include you and your browser/device and use of the Service. We use and disclose these categories for the purposes and recipient categories described above. WorkBit does not sell personal information for money.",
        ],
      },
      {
        heading: "10. Submitting a privacy request",
        paragraphs: [
          "Submit an access, correction, deletion, restriction, portability, objection, or California opt-out request through WorkBit Support or workbitbd@gmail.com. We may request information reasonably needed to verify your identity and protect your account. An authorized agent may submit a request where the law permits, subject to verification. We will respond within the period required by applicable law, explain a denial where required, and will not discriminate against you for exercising a privacy right.",
          "WorkBit does not currently provide self-service account deletion. You may request deletion through the process above. Some transaction, payment, security, or audit records may need to be retained or restricted rather than erased.",
        ],
      },
      {
        heading: "11. Children, changes, and contact",
        paragraphs: [
          "The Service is intended for people aged 18 or older (or the higher age of majority where required). WorkBit does not knowingly allow minors to register. Contact WorkBit if you believe a minor has provided information.",
          "We may update this Policy and publish the revised version and effective date. WorkBit Ltd, USA is the named operator. Privacy contact / Data Protection Officer: workbitbd@gmail.com.",
        ],
      },
    ],
  },
  "reward-policy": {
    eyebrow: "WALLET RECORDS",
    title: "Reward Policy",
    intro:
      "WorkBit has removed external advertising, affiliate-store, and offer-provider integrations. No new provider-based rewards can be earned through those services.",
    sections: [
      {
        heading: "1. Existing wallet records",
        paragraphs: [
          "Reward and wallet transactions recorded before the integrations were removed remain in account history and may be retained for accounting, support, or audit purposes. This change does not erase or alter historical transaction records.",
        ],
      },
      {
        heading: "2. Current availability",
        bullets: [
          "Third-party advertising placements are no longer loaded by WorkBit.",
          "Affiliate-store catalogs and offerwalls are no longer available.",
          "No new offer or ad callbacks can create wallet rewards through WorkBit.",
        ],
      },
      {
        heading: "3. Historical reward status",
        paragraphs: [
          "Previously recorded reward decisions and wallet transactions remain subject to their existing status. Approved historical credits continue to appear in the wallet ledger; pending or reversed records are not treated as available balance.",
        ],
      },
      {
        heading: "4. Wallet and withdrawals",
        paragraphs: [
          "Wallet balances, transaction history, and eligible withdrawal requests remain available. Withdrawals continue to follow the current Withdrawal Policy and account requirements.",
        ],
      },
      {
        heading: "5. No earnings promise",
        paragraphs: [
          "A package purchase does not guarantee earnings or a financial return. WorkBit does not currently offer new provider-based earning tasks.",
        ],
      },
      {
        heading: "6. Questions about historical activity",
        paragraphs: [
          "For a question about a previously recorded reward or wallet transaction, contact WorkBit Support and include the transaction reference shown in your account.",
        ],
      },
      {
        heading: "7. Policy changes",
        paragraphs: [
          "This policy may change as WorkBit account and wallet features change. Historical transactions remain recorded in your wallet ledger.",
        ],
      },
    ],
  },
  "withdrawal-policy": {
    eyebrow: "GETTING PAID",
    title: "Withdrawal Policy",
    intro:
      "This policy describes how WorkBit withdrawal requests are submitted and reviewed. Withdrawal availability depends on verified account status, withdrawable earnings, configured payout settings, and administrator review.",
    sections: [
      {
        heading: "1. Eligible balance",
        paragraphs: [
          "Only available earning balance can be withdrawn. Deposit balance is reserved for package purchases and renewals and is not withdrawable. Pending, rejected, reversed, or otherwise unapproved rewards are not part of withdrawable earnings.",
        ],
      },
      {
        heading: "2. Minimum and currency",
        paragraphs: [
          "Wallets and withdrawal requests are denominated in USD. The current minimum is configured by WorkBit and defaults to $5 USD; check the withdrawal screen for the amount currently in force. You cannot request more than your available withdrawable balance.",
        ],
      },
      {
        heading: "3. Available payout methods and conversion",
        paragraphs: [
          "The current manual payout flow supports bKash or Nagad mobile-banking details for a BDT payout. WorkBit must configure the USD/BDT exchange rate before requests can be submitted. The rate and estimated BDT payout are recorded when you submit the request; later rate changes do not change that request's snapshot.",
        ],
      },
      {
        heading: "4. Account and request requirements",
        bullets: [
          "Your account must be active and your email verified.",
          "Enter a payout destination that belongs to you and is accurate.",
          "Only one withdrawal can be pending or processing for your account at a time.",
          "Requests are unavailable if secure payout storage or the administrator-managed exchange rate is not configured.",
        ],
      },
      {
        heading: "5. Review and processing",
        paragraphs: [
          "Withdrawal requests are manually reviewed. When you submit a request, the requested amount is reserved from your available wallet balance. An administrator may approve it for processing, reject it and release the reserved amount back to your wallet, or mark it completed after payout. Processing times can vary; WorkBit does not promise a fixed payout timeline.",
          "WorkBit may ask for information needed to verify a request or investigate suspected errors or abuse. Keep your account and payout details secure.",
        ],
      },
      {
        heading: "6. Fees, taxes, and errors",
        paragraphs: [
          "Any applicable payout-provider charges will be shown where WorkBit can determine them before processing; third-party charges may also apply. You are responsible for determining whether rewards or payouts are taxable where you live. Contact support promptly if you think a request or payout record is incorrect.",
        ],
      },
      {
        heading: "7. Contact and updates",
        paragraphs: [
          "For a withdrawal question, include the request reference and contact WorkBit using the support contact provided in your account communications. WorkBit Ltd, USA may update this policy as payout methods and legal requirements change; the current version is published on this page.",
        ],
      },
    ],
  },
};

export function PolicyPage({ policy }: { policy: keyof typeof documents }) {
  const document = documents[policy];

  return (
    <main className="landing policy-page">
      <header className="landing-nav">
        <Link className="brand landing-brand" href="/">
          <i>W</i> WorkBit
        </Link>
        <nav aria-label="Policy navigation">
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/reward-policy">Reward policy</Link>
          <Link href="/withdrawal-policy">Withdrawal policy</Link>
        </nav>
        <div className="nav-actions">
          <Link className="text-link" href="/">Back to home</Link>
        </div>
      </header>

      <section className="policy-hero">
        <span className="eyebrow">{document.eyebrow}</span>
        <h1>{document.title}</h1>
        <p>{document.intro}</p>
        <small>WorkBit Ltd, USA · Last updated October 11, 2026</small>
      </section>

      <article className="policy-content">
        {document.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {section.bullets && (
              <ul>
                {section.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
        <nav className="policy-related" aria-label="Related WorkBit policies">
          <span>Related policies</span>
          <Link href="/terms">Terms of Service</Link>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/reward-policy">Reward Policy</Link>
          <Link href="/withdrawal-policy">Withdrawal Policy</Link>
        </nav>
      </article>

      <footer className="landing-footer">
        <Link className="brand landing-brand" href="/">
          <i>W</i> WorkBit
        </Link>
        <span>Account. Wallet. Clarity.</span>
        <nav aria-label="Legal and information">
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/reward-policy">Reward policy</Link>
          <Link href="/withdrawal-policy">Withdrawal policy</Link>
        </nav>
        <small>Previously recorded rewards remain visible in wallet history.</small>
      </footer>
    </main>
  );
}
