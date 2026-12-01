"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, BadgeCheck, Check, Clock3, Menu, PackageCheck, ShieldCheck, Sparkles, UsersRound, WalletCards, X } from "lucide-react";
import { api } from "../lib/api";
import { formatUsd } from "../lib/utils";
import { Alert, AlertDescription } from "./ui/alert";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./ui/accordion";
import { Skeleton } from "./ui/skeleton";

type PublicStats = {
  registered_users: number;
  total_payouts_bdt: number | string;
  active_packages: number;
};

type EarningPackage = {
  code: string;
  name: string;
  description: string;
  amount: number | string;
  currency: string;
  duration_days: number;
};

const publicStatItems = [
  {
    key: "registered_users",
    label: "Registered users",
    icon: UsersRound,
    tone: "mint",
  },
  {
    key: "total_payouts_bdt",
    label: "Paid out",
    icon: WalletCards,
    tone: "navy",
  },
  {
    key: "active_packages",
    label: "Active packages",
    icon: PackageCheck,
    tone: "teal",
  },
] as const;

function formatCompactNumber(value: number, maximumFractionDigits = 1): string {
  return new Intl.NumberFormat(undefined, {
    notation: "compact",
    maximumFractionDigits,
  }).format(value);
}

const steps = [
  ["01", "Create your account", "Set up your profile and verify your email address."],
  ["02", "Review your options", "Read the package details and payment terms before choosing."],
  ["03", "Track activity", "Review account, payment, and wallet updates in one place."],
  ["04", "Manage your balance", "Check your transaction history and withdrawal status."],
];

export function LandingPage() {
  const [publicStats, setPublicStats] = useState<PublicStats | null>(null);
  const [statsError, setStatsError] = useState("");
  const [packages, setPackages] = useState<EarningPackage[]>([]);
  const [packagesLoading, setPackagesLoading] = useState(true);
  const [packagesError, setPackagesError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;
    api<EarningPackage[]>("/public/packages")
      .then((result) => { if (active) setPackages(result); })
      .catch((error: unknown) => {
        if (active) {
          setPackagesError(error instanceof Error ? error.message : "Package information is temporarily unavailable.");
        }
      })
      .finally(() => { if (active) setPackagesLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    api<PublicStats>("/public/stats")
      .then((result) => { if (active) setPublicStats(result); })
      .catch((error: unknown) => {
        if (active) {
          setStatsError(error instanceof Error ? error.message : "Platform statistics are temporarily unavailable.");
        }
      });
    return () => { active = false; };
  }, []);

  function formatStat(key: (typeof publicStatItems)[number]["key"]): string {
    if (!publicStats) return "—";
    if (key === "registered_users") {
      return formatCompactNumber(publicStats.registered_users);
    }
    if (key === "total_payouts_bdt") {
      return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: "BDT",
        notation: "compact",
        maximumFractionDigits: 1,
      }).format(Number(publicStats.total_payouts_bdt));
    }
    if (key === "active_packages") {
      return new Intl.NumberFormat().format(publicStats.active_packages);
    }
    return "—";
  }

  function formatDuration(days: number): string {
    if (days % 365 === 0) {
      const years = days / 365;
      return `${years} ${years === 1 ? "year" : "years"}`;
    }
    return `${days} ${days === 1 ? "day" : "days"}`;
  }

  return (
    <main className="landing">
      <header className="landing-nav">
        <Link className="brand landing-brand" href="/" aria-label="WorkBit home"><i>W</i><span>WorkBit</span></Link>
        <nav id="landing-navigation" className={mobileMenuOpen ? "is-open" : undefined} aria-label="Main navigation" onClick={() => setMobileMenuOpen(false)}>
          <Link href="/">Home</Link><a href="#how-it-works">How it works</a><a href="#faq">FAQ</a>
          <div className="landing-mobile-nav-actions">
            <Button variant="ghost" asChild><Link href="/login">Log in</Link></Button>
            <Button className="primary" asChild><Link href="/register">Get started <ArrowUpRight size={15} /></Link></Button>
          </div>
        </nav>
        <div className="nav-actions"><Button variant="ghost" asChild><Link href="/login">Log in</Link></Button><Button className="primary" asChild><Link href="/register">Get started <ArrowUpRight size={15} /></Link></Button></div>
        <Button
          className="landing-mobile-menu-toggle"
          variant="ghost"
          size="icon"
          type="button"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileMenuOpen}
          aria-controls="landing-navigation"
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          {mobileMenuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </Button>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">A CLEARER WAY TO MANAGE YOUR ACCOUNT</span>
          <h1>Your WorkBit account, <span>in one place.</span></h1>
          <p>Review your account activity, package details, wallet balance, and withdrawal status from one straightforward dashboard.</p>
          <div className="hero-actions"><Button className="primary" asChild><Link href="/register">Create account</Link></Button><Button className="secondary" variant="outline" asChild><Link href="/login">Log in <span aria-hidden="true">→</span></Link></Button></div>
          <p className="hero-footnote">Check the terms and payment status in your account before taking action.</p>
        </div>
        <div className="hero-visual" aria-label="Illustration of account and wallet status">
          <div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" />
          <Card className="visual-card activity-preview" asChild><article><span className="preview-icon">✦</span><div><small>ACCOUNT ACTIVITY</small><strong>Payment recorded</strong></div><span className="preview-check">✓</span></article></Card>
          <Card className="visual-card balance-preview" asChild><article><small>WALLET STATUS</small><strong>Balance overview</strong><div className="progress-track"><i /></div><span>Review transactions anytime</span></article></Card>
          <div className="visual-stamp">TRACKED<br />BY LEDGER</div>
        </div>
      </section>

      <section className="public-stats" aria-label="Live WorkBit platform statistics">
        <div className="public-stats-heading">
          <span className="eyebrow">WORKBIT IN NUMBERS</span>
          <span><i aria-hidden="true" /> Live platform data</span>
        </div>
        <div className="public-stats-grid">
          {statsError ? (
            <p className="public-stats-message" role="status">{statsError}</p>
          ) : publicStats ? (
            publicStatItems.map(({ key, label, icon: Icon, tone }) => (
              <article className="public-stat-card" key={key}>
                <span className={`public-stat-icon ${tone}`} aria-hidden="true">
                  <Icon size={23} strokeWidth={2} />
                </span>
                <strong className={key === "total_payouts_bdt" ? "payout-stat" : ""}>
                  {formatStat(key)}
                </strong>
                <span className="public-stat-label">{label}</span>
              </article>
            ))
          ) : (
            publicStatItems.map(({ key, label, tone }) => (
              <article className="public-stat-card is-loading" key={key} aria-hidden="true">
                <span className={`public-stat-icon ${tone}`} />
                <span className="public-stat-value-skeleton" />
                <span className="public-stat-label">{label}</span>
              </article>
            ))
          )}
        </div>
      </section>

      <section className="section-wrap package-section" id="earning-packages">
        <div className="section-heading section-heading-row">
          <div>
            <span className="eyebrow">CHOOSE YOUR ACCESS</span>
            <h2>Optional Packages</h2>
            <p>Review each package&apos;s access details, price, term, and payment requirements before choosing.</p>
          </div>
          <Link className="text-link" href="/packages">Package details <span aria-hidden="true">→</span></Link>
        </div>
        {packagesLoading ? (
          <div className="package-grid" aria-label="Loading earning packages">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <Card className="package-preview-card package-preview-loading" key={item}>
                <Skeleton className="h-5 w-1/3" />
                <Skeleton className="h-10 w-1/2" />
                <Skeleton className="h-4 w-2/3" />
              </Card>
            ))}
          </div>
        ) : packagesError ? (
          <Alert className="state error-state" variant="destructive" role="alert">
            <AlertDescription>{packagesError}</AlertDescription>
          </Alert>
        ) : packages.length ? (
          <div className="package-grid">
            {packages.map((item, index) => (
              <Card
                className={`package-preview-card${index === 1 ? " package-preview-featured" : ""}`}
                key={item.code}
              >
                <div className="package-preview-topline">
                  <span className="package-preview-icon" aria-hidden="true">
                    {index === 1 ? <Sparkles size={19} /> : <PackageCheck size={19} />}
                  </span>
                  <span className={`package-term-tag${index === 1 ? " featured" : ""}`}>
                    {formatDuration(item.duration_days)}
                  </span>
                </div>
                <p className="package-preview-kicker">{item.duration_days >= 730 ? "LONG-TERM ACCESS" : "GET STARTED"}</p>
                <h3>{item.name}</h3>
                <div className="package-preview-price">
                  <strong>
                    {formatUsd(item.amount, { minimumFractionDigits: 0 })}
                  </strong>
                  <span>/{formatDuration(item.duration_days)}</span>
                </div>
                <p className="package-preview-description">{item.description || "Review the package terms in your account before purchase."}</p>
                <ul className="package-preview-points">
                  <li><Check size={15} /> Admin-reviewed payment</li>
                  <li><Clock3 size={15} /> {formatDuration(item.duration_days)} package term</li>
                </ul>
                <Button className={index === 1 ? "primary package-preview-cta featured" : "secondary package-preview-cta"} variant={index === 1 ? "default" : "outline"} asChild>
                  <Link href="/packages">View optional package <span aria-hidden="true">→</span></Link>
                </Button>
              </Card>
            ))}
          </div>
        ) : (
          <div className="empty featured-empty">
            <strong>No earning packages are available right now.</strong>
            <span>Please check back later.</span>
          </div>
        )}
      </section>

      <section className="section-wrap" id="how-it-works">
        <div className="section-heading"><span className="eyebrow">SIMPLE BY DESIGN</span><h2>Know where things stand</h2><p>Review account and wallet activity with clear status updates.</p></div>
        <div className="steps-grid">{steps.map(([number, title, copy]) => <Card className="step-card" key={number}><span>{number}</span><h3>{title}</h3><p>{copy}</p></Card>)}</div>
      </section>

      <section className="benefit-band"><div className="section-wrap benefits"><div><span className="eyebrow">BUILT AROUND CLARITY</span><h2>Know what is pending.<br />Know what is available.</h2></div><div className="benefit-list"><p><b>01</b><span><strong>Account status</strong>Check your profile and verification state.</span></p><p><b>02</b><span><strong>Wallet records</strong>Review balances and past transactions.</span></p><p><b>03</b><span><strong>Payment updates</strong>Follow package and withdrawal status in your account.</span></p></div></div></section>

      <section className="section-wrap faq-section" id="faq">
        <div className="faq-visual" role="img" aria-label="Illustration of WorkBit account features">
          <div className="faq-visual-glow" />
          <div className="faq-visual-window">
            <div className="faq-visual-window-head"><span><i /><i /><i /></span><small>ACCOUNT OVERVIEW</small><ShieldCheck size={16} /></div>
            <div className="faq-visual-title"><span className="eyebrow">YOUR WORKBIT ACCOUNT</span><strong>Manage your<br />account clearly.</strong></div>
            <div className="faq-category-tiles">
              <div><span className="faq-category-icon mint"><WalletCards size={19} /></span><b>Wallet</b><small>Balances</small></div>
              <div><span className="faq-category-icon blue"><PackageCheck size={19} /></span><b>Packages</b><small>Terms</small></div>
              <div><span className="faq-category-icon violet"><BadgeCheck size={19} /></span><b>Profile</b><small>Status</small></div>
              <div><span className="faq-category-icon gold"><Check size={19} /></span><b>Support</b><small>Help</small></div>
            </div>
            <div className="faq-visual-foot"><span><i /> Clear account status</span><span>View dashboard <ArrowUpRight size={13} /></span></div>
          </div>
          <div className="faq-visual-badge"><span><ShieldCheck size={18} /></span><div><b>Built on clarity</b><small>Track every step</small></div></div>
        </div>
        <div className="faq-content">
          <div className="section-heading"><span className="eyebrow">GOOD TO KNOW</span><h2>Frequently asked questions</h2><p>Clear answers before you get started.</p></div>
          <Accordion className="faq-grid" type="single" collapsible>
            <AccordionItem className="faq-item" value="package"><AccordionTrigger className="faq-question">Where can I review package details?</AccordionTrigger><AccordionContent className="faq-answer">Open the Packages page to review current terms, duration, and payment instructions before making a decision.</AccordionContent></AccordionItem>
            <AccordionItem className="faq-item" value="payment"><AccordionTrigger className="faq-question">Where can I check a payment?</AccordionTrigger><AccordionContent className="faq-answer">Sign in and review your package purchase or withdrawal status in your account.</AccordionContent></AccordionItem>
            <AccordionItem className="faq-item" value="eligibility"><AccordionTrigger className="faq-question">Are third-party ads and offerwalls available?</AccordionTrigger><AccordionContent className="faq-answer">No. WorkBit has removed its external advertising and offer-provider integrations.</AccordionContent></AccordionItem>
            <AccordionItem className="faq-item" value="activity"><AccordionTrigger className="faq-question">Where can I see past wallet activity?</AccordionTrigger><AccordionContent className="faq-answer">Sign in to review your wallet balances and existing transaction history.</AccordionContent></AccordionItem>
          </Accordion>
        </div>
      </section>

      <section className="final-cta"><span className="eyebrow">YOUR NEXT STEP</span><h2>Manage your account with confidence.</h2><p>Create an account to review your WorkBit profile, wallet, and account activity.</p><Button className="primary" asChild><Link href="/register">Create your WorkBit account</Link></Button></section>

      <footer className="landing-footer">
        <div className="landing-footer-main">
          <div className="landing-footer-brand">
            <Link className="brand landing-brand" href="/"><i>W</i><span>WorkBit</span></Link>
            <p>WorkBit account and wallet management.</p>
          </div>
          <div className="landing-footer-column"><strong>Explore</strong><Link href="/trust">Trust center</Link><Link href="/packages">Packages</Link><a href="#how-it-works">How it works</a></div>
          <div className="landing-footer-column"><strong>Your account</strong><Link href="/register">Create account</Link><Link href="/login">Log in</Link><a href="#faq">FAQs</a></div>
          <div className="landing-footer-column"><strong>Policies</strong><Link href="/terms">Terms of service</Link><Link href="/privacy">Privacy policy</Link><Link href="/reward-policy">Reward policy</Link><Link href="/withdrawal-policy">Withdrawal policy</Link></div>
        </div>
        <div className="landing-footer-bottom"><small>Review package and payment terms before making a purchase or withdrawal request.</small><span>© {new Date().getFullYear()} WorkBit</span></div>
      </footer>
    </main>
  );
}
