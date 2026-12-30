"use client";

import Link from "next/link";
import { useEffect, useState, type MouseEvent } from "react";
import {
  ArrowUpRight,
  Check,
  Clock3,
  Coins,
  Crown,
  Gamepad2,
  Gem,
  Gift,
  Menu,
  PackageCheck,
  Play,
  Rocket,
  Send,
  ShieldCheck,
  Smile,
  Smartphone,
  Star,
  TrendingUp,
  UsersRound,
  Wallet,
  WalletCards,
  X,
} from "lucide-react";
import { AAdsBannerPlacement } from "./ads/providers/a-ads/banner";
import { ApiError, api } from "../lib/api";
import { formatUsd } from "../lib/utils";
import { Alert, AlertDescription } from "./ui/alert";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./ui/accordion";
import { Skeleton } from "./ui/skeleton";

type LandingOffer = {
  id: string;
  title: string;
  description: string;
  category: string;
  sourceName: string;
  rewardUsd: string | null;
  estimatedMinutes: number | null;
  rewardIsMaximum?: boolean;
};

type LandingProvider = {
  id: string;
  name: string;
  category: string;
  description: string;
};

function interleaveLandingOffers(groups: LandingOffer[][]): LandingOffer[] {
  const offers: LandingOffer[] = [];
  for (let index = 0; groups.some((group) => index < group.length); index += 1) {
    for (const group of groups) {
      if (group[index]) offers.push(group[index]);
    }
  }
  return offers;
}

type PublicStats = {
  registered_users: number;
  total_payouts_bdt: number | string;
  active_packages: number;
  offer_approval_rate: number | string | null;
};

type EarningPackage = {
  code: string;
  name: string;
  description: string;
  amount: number | string;
  currency: string;
  duration_days: number;
};

type TutorialVideo = {
  id: string;
  title: string;
  description: string;
  video_url: string;
};

const publicStatItems = [
  {
    key: "registered_users",
    label: "Registered users",
    icon: UsersRound,
    tone: "orange",
  },
  {
    key: "user_rating",
    label: "User rating",
    icon: Star,
    tone: "orange",
  },
  {
    key: "trust",
    label: "Trust & safety",
    icon: ShieldCheck,
    tone: "orange",
  },
] as const;

function formatCompactNumber(value: number, maximumFractionDigits = 1): string {
  return new Intl.NumberFormat(undefined, {
    notation: "compact",
    maximumFractionDigits,
  }).format(value);
}

const steps = [
  { number: "01", title: "Choose an offer", copy: "Explore opportunities available for your country and device.", icon: Smartphone },
  { number: "02", title: "Complete the task", copy: "Follow the offer requirements and complete the activity.", icon: Check },
  { number: "03", title: "Get verified", copy: "The provider confirms the conversion before WorkBit records a reward.", icon: ShieldCheck },
  { number: "04", title: "Track your reward", copy: "See pending and available amounts in your account ledger.", icon: Gift },
];

const packageIcons = [Gem, Star, Crown, Crown, Rocket, Gem];

export function LandingPage() {
  const [catalogOffers, setCatalogOffers] = useState<LandingOffer[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [catalogWarning, setCatalogWarning] = useState("");
  const [catalogAccess, setCatalogAccess] = useState<"checking" | "guest" | "authenticated" | "unavailable">("checking");
  const [publicProviders, setPublicProviders] = useState<LandingProvider[]>([]);
  const [publicStats, setPublicStats] = useState<PublicStats | null>(null);
  const [statsError, setStatsError] = useState("");
  const [packages, setPackages] = useState<EarningPackage[]>([]);
  const [packagesLoading, setPackagesLoading] = useState(true);
  const [packagesError, setPackagesError] = useState("");
  const [tutorialVideos, setTutorialVideos] = useState<TutorialVideo[]>([]);
  const [tutorialVideosLoading, setTutorialVideosLoading] = useState(true);
  const [tutorialVideosError, setTutorialVideosError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileMenuVisible, setMobileMenuVisible] = useState(false);
  const visiblePublicProviders = ["Surveys", "Games", "Others"].flatMap((category) =>
    publicProviders.filter((provider) => provider.category === category).slice(0, 2),
  );

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    let active = true;

    async function loadLandingCatalog() {
      try {
        const session = await api<{ authenticated: boolean }>("/auth/session");
        if (!active) return;
        if (!session.authenticated) {
          const providers = await api<LandingProvider[]>("/offers/providers/public");
          if (!active) return;
          setPublicProviders(providers);
          setCatalogAccess("guest");
          return;
        }

        setCatalogAccess("authenticated");
        const results = await Promise.allSettled([
          api<{ surveys: { id: string; title: string; estimated_time_minutes: number | null; user_reward_usd: string }[] }>("/offers/providers/theoremreach/surveys"),
          api<{ surveys: { id: string; title: string; estimated_time_minutes: number; estimated_user_reward_usd: string }[] }>("/offers/providers/timewall/surveys"),
          api<{ offers: { id: string; title: string; category: string; description: string; estimated_user_reward_usd: string; estimated_user_reward_max_usd: string | null; is_variable: boolean }[] }>("/offers/providers/moonetix/catalog"),
          api<{ offers: { id: string; title: string; description: string; estimated_user_reward_usd: string }[] }>("/offers/providers/offerwall-me/catalog"),
          api<{ offers: { id: number; title: string; description: string; categories: string[]; user_reward_usd: string; reward_up_to: boolean }[] }>("/offers/providers/offerwall-gg/catalog?page=1&limit=10"),
          api<{ wall_url: string }>("/offers/providers/cpx-research/wall-url"),
          api<{ api_key: string; sub_id: string; sig?: string }>("/offers/providers/bitcotasks/sdk-config"),
          api<{ wall_url: string }>("/offers/providers/offerwall-ad/wall-url"),
        ]);
        if (!active) return;

        const [theoremReach, timewall, moonetix, offerwallMe, offerwallGG, cpxWall, bitcoTasks, offerwallAd] = results;
        const offers = interleaveLandingOffers([
          theoremReach.status === "fulfilled"
            ? theoremReach.value.surveys.map((survey) => ({
              id: `theoremreach-${survey.id}`,
              title: survey.title,
              description: "Complete an eligible survey.",
              category: "Survey",
              sourceName: "TheoremReach",
              rewardUsd: survey.user_reward_usd,
              estimatedMinutes: survey.estimated_time_minutes,
            }))
            : [],
          timewall.status === "fulfilled"
            ? timewall.value.surveys.map((survey) => ({
              id: `timewall-${survey.id}`,
              title: survey.title,
              description: "Complete an eligible survey.",
              category: "Survey",
              sourceName: "TimeWall",
              rewardUsd: survey.estimated_user_reward_usd,
              estimatedMinutes: survey.estimated_time_minutes,
            }))
            : [],
          moonetix.status === "fulfilled"
            ? moonetix.value.offers.map((offer) => ({
              id: `moonetix-${offer.id}`,
              title: offer.title,
              description: offer.description,
              category: offer.category,
              sourceName: "Moonetix",
              rewardUsd: offer.estimated_user_reward_max_usd ?? offer.estimated_user_reward_usd,
              estimatedMinutes: null,
              rewardIsMaximum: offer.is_variable && Boolean(offer.estimated_user_reward_max_usd),
            }))
            : [],
          offerwallMe.status === "fulfilled"
            ? offerwallMe.value.offers.map((offer) => ({
              id: `offerwall-me-${offer.id}`,
              title: offer.title,
              description: offer.description,
              category: "Offer",
              sourceName: "Offerwall.me",
              rewardUsd: offer.estimated_user_reward_usd,
              estimatedMinutes: null,
            }))
            : [],
          offerwallGG.status === "fulfilled"
            ? offerwallGG.value.offers.map((offer) => ({
              id: `offerwall-gg-${offer.id}`,
              title: offer.title,
              description: offer.description,
              category: offer.categories[0] || "Offer",
              sourceName: "Offerwall.GG",
              rewardUsd: offer.user_reward_usd,
              estimatedMinutes: null,
              rewardIsMaximum: offer.reward_up_to,
            }))
            : [],
          cpxWall.status === "fulfilled"
            ? [{
              id: "cpx-research-wall",
              title: "Browse more surveys",
              description: "Explore additional surveys and check your eligibility.",
              category: "Survey",
              sourceName: "CPX Research",
              rewardUsd: null,
              estimatedMinutes: null,
            }]
            : [],
          bitcoTasks.status === "fulfilled"
            ? [{
              id: "bitcotasks-wall",
              title: "Browse tasks and activities",
              description: "Explore available tasks, surveys, videos, and other activities.",
              category: "Tasks",
              sourceName: "BitcoTasks",
              rewardUsd: null,
              estimatedMinutes: null,
            }]
            : [],
          offerwallAd.status === "fulfilled"
            ? [{
              id: "offerwall-ad-wall",
              title: "Explore more offers",
              description: "Browse additional offers and check your eligibility.",
              category: "Offer",
              sourceName: "Offerwall.AD",
              rewardUsd: null,
              estimatedMinutes: null,
            }]
            : [],
        ]).slice(0, 3);

        setCatalogOffers(offers);
        const unavailableSources = results.filter(
          (result) =>
            result.status === "rejected" &&
            !(result.reason instanceof ApiError && result.reason.status === 404),
        ).length;
        if (unavailableSources > 0) {
          setCatalogWarning("Some offer providers are temporarily unavailable. Showing offers from the providers that responded.");
        }
      } catch (error: unknown) {
        if (active) {
          setCatalogAccess("unavailable");
          setCatalogError(error instanceof Error ? error.message : "Live offers are temporarily unavailable.");
        }
      } finally {
        if (active) setCatalogLoading(false);
      }
    }

    void loadLandingCatalog();
    return () => { active = false; };
  }, []);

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
    api<TutorialVideo[]>("/public/tutorial-videos")
      .then((result) => { if (active) setTutorialVideos(result); })
      .catch((error: unknown) => {
        if (active) {
          setTutorialVideosError(error instanceof Error ? error.message : "Tutorial videos are temporarily unavailable.");
        }
      })
      .finally(() => { if (active) setTutorialVideosLoading(false); });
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
    if (key === "user_rating") return "—";
    return "—";
  }

  function formatDuration(days: number): string {
    if (days % 365 === 0) {
      const years = days / 365;
      return `${years} ${years === 1 ? "year" : "years"}`;
    }
    return `${days} ${days === 1 ? "day" : "days"}`;
  }

  function navigateToSection(
    event: MouseEvent<HTMLAnchorElement>,
    targetId: string,
    closeMenu = false,
  ) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const target = document.getElementById(targetId);
    if (!target) return;

    const scrollToTarget = () => {
      window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
      target.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start",
      });
    };

    if (closeMenu) {
      setMobileMenuOpen(false);
      window.setTimeout(scrollToTarget, 300);
      return;
    }
    scrollToTarget();
  }

  return (
    <main id="top" className="min-h-screen overflow-x-clip bg-white text-[#292d31]">
      <header id="landing-header" className="sticky top-0 z-50 h-20 w-full border-b border-[#f3ece7] bg-white/95 shadow-md backdrop-blur-md">
        <div className="mx-auto flex h-full w-full max-w-[1248px] items-center justify-between px-6">
          <Link className="inline-flex shrink-0 items-center gap-2 font-extrabold tracking-tight text-[#292d31]" href="/" aria-label="WorkBit home">
            <i className="grid size-8 place-items-center rounded-lg bg-[#ff7100] text-sm not-italic text-white">W</i>
            <span className="text-xl">WorkBit</span>
          </Link>
          <nav id="landing-navigation" className="hidden items-center gap-8 text-sm font-semibold md:flex" aria-label="Main navigation">
            <a className="py-2 text-[#34383c] no-underline hover:text-[#f26500]" href="#top" onClick={(event) => navigateToSection(event, "top")}>Home</a>
            <a className="py-2 text-[#34383c] no-underline hover:text-[#f26500]" href="#offers" onClick={(event) => navigateToSection(event, "offers")}>Offers</a>
            <a className="py-2 text-[#34383c] no-underline hover:text-[#f26500]" href="#how-it-works" onClick={(event) => navigateToSection(event, "how-it-works")}>How it works</a>
            <a className="py-2 text-[#34383c] no-underline hover:text-[#f26500]" href="#faq" onClick={(event) => navigateToSection(event, "faq")}>FAQ</a>
            <a className="py-2 text-[#34383c] no-underline hover:text-[#f26500]" href="#tutorials" onClick={(event) => navigateToSection(event, "tutorials")}>Tutorials</a>
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            <Button variant="outline" asChild><Link href="/login">Login</Link></Button>
            <Button asChild><Link href="/register">Register <ArrowUpRight size={15} /></Link></Button>
          </div>
          <Button
            className="md:hidden"
            variant="ghost"
            size="icon"
            type="button"
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="landing-mobile-navigation"
            onClick={() => {
              setMobileMenuVisible(true);
              setMobileMenuOpen(true);
            }}
          >
            <Menu size={20} aria-hidden="true" />
          </Button>
        </div>
      </header>
      {mobileMenuVisible && (
        <div
          id="landing-mobile-navigation"
          className={`landing-mobile-menu fixed inset-0 z-[60] flex h-dvh w-screen flex-col bg-white px-6 pb-6 md:hidden ${mobileMenuOpen ? "" : "is-closing"}`}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          onAnimationEnd={(event) => {
            if (!mobileMenuOpen && event.target === event.currentTarget) setMobileMenuVisible(false);
          }}
        >
          <div className="flex h-20 shrink-0 items-center justify-between">
            <Link className="inline-flex items-center gap-2 font-extrabold tracking-tight text-[#292d31]" href="/" aria-label="WorkBit home" onClick={() => setMobileMenuOpen(false)}>
              <i className="grid size-8 place-items-center rounded-lg bg-[#ff7100] text-sm not-italic text-white">W</i>
              <span className="text-xl">WorkBit</span>
            </Link>
            <Button variant="ghost" size="icon" type="button" aria-label="Close navigation menu" onClick={() => setMobileMenuOpen(false)}>
              <X size={21} aria-hidden="true" />
            </Button>
          </div>
          <nav className="mt-10 flex flex-col" aria-label="Main navigation">
            <a className="border-b border-[#f3ece7] py-4 text-xl font-semibold text-[#34383c] no-underline hover:text-[#f26500]" href="#top" onClick={(event) => navigateToSection(event, "top", true)}>Home</a>
            <a className="border-b border-[#f3ece7] py-4 text-xl font-semibold text-[#34383c] no-underline hover:text-[#f26500]" href="#offers" onClick={(event) => navigateToSection(event, "offers", true)}>Offers</a>
            <a className="border-b border-[#f3ece7] py-4 text-xl font-semibold text-[#34383c] no-underline hover:text-[#f26500]" href="#how-it-works" onClick={(event) => navigateToSection(event, "how-it-works", true)}>How it works</a>
            <a className="border-b border-[#f3ece7] py-4 text-xl font-semibold text-[#34383c] no-underline hover:text-[#f26500]" href="#faq" onClick={(event) => navigateToSection(event, "faq", true)}>FAQ</a>
            <a className="border-b border-[#f3ece7] py-4 text-xl font-semibold text-[#34383c] no-underline hover:text-[#f26500]" href="#tutorials" onClick={(event) => navigateToSection(event, "tutorials", true)}>Tutorials</a>
          </nav>
          <div className="mt-auto grid grid-cols-2 gap-3">
            <Button variant="outline" asChild><Link href="/login" onClick={() => setMobileMenuOpen(false)}>Login</Link></Button>
            <Button asChild><Link href="/register" onClick={() => setMobileMenuOpen(false)}>Register <ArrowUpRight size={15} /></Link></Button>
          </div>
        </div>
      )}

      <section className="relative mx-auto grid min-h-[570px] w-full max-w-[1248px] grid-cols-1 items-center gap-8 overflow-hidden bg-[radial-gradient(ellipse_at_76%_48%,rgba(255,229,199,0.58),transparent_36%)] px-6 py-16 sm:py-20 md:grid-cols-[minmax(0,1.04fr)_minmax(0,.96fr)] md:gap-7 max-[700px]:grid-cols-1">
        <div className="relative z-10 max-w-[620px] motion-safe:animate-fade-up motion-reduce:animate-none">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff0e4] px-3 py-2 text-[11px] font-extrabold tracking-wide text-[#f26500]">
            A SMART WAY TO EARN <ArrowUpRight size={14} aria-hidden="true" />
          </span>
          <h1 className="my-6 max-w-[680px] text-[clamp(2.5rem,4.8vw,4.5rem)] font-extrabold leading-[.9] tracking-[-.05em] text-[#2c3034] max-[620px]:text-[clamp(1.875rem,9.6vw,2.5rem)]">
            Make your<br />
            <span className="landing-hero-second-line">next task<br className="landing-hero-mobile-break" />{" "}
              <span className="relative inline-block italic text-[#ff6b00] after:absolute after:inset-x-0 after:-bottom-2 after:h-1.5 after:-rotate-2 after:rounded-full after:bg-gradient-to-r after:from-[#ff6b00] after:to-[#ff9a37] after:content-['']">count.</span>
            </span>
          </h1>
          <p className="m-0 max-w-[620px] text-base leading-[1.65] text-[#667078]">
            Start for free and discover flexible offers, from app tasks to surveys. Complete eligible tasks and track provider-verified rewards.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3.5 max-[380px]:flex-col max-[380px]:items-stretch">
            <Button className="min-h-12 min-w-[180px] rounded-full bg-gradient-to-r from-[#ff7100] to-[#ff8a00] px-6 text-base font-bold shadow-[0_10px_24px_rgba(255,111,0,0.24)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_rgba(255,111,0,0.3)]" asChild>
              <Link href="/register">Get Started <ArrowUpRight size={16} /></Link>
            </Button>
            <Button className="min-h-12 min-w-[180px] rounded-full border border-[#f1e6de] bg-white/90 px-6 text-base font-bold text-[#303438] shadow-[0_8px_20px_rgba(55,40,30,0.07)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white" variant="outline" asChild>
              <Link href="/offers"><Gamepad2 size={16} className="text-[#f36b00]" />Explore Offers</Link>
            </Button>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-y-2 text-xs font-semibold text-[#6a7278] sm:text-sm">
            <span className="inline-flex items-center gap-1.5 pr-3"><Check size={13} className="text-[#ff7100]" />No purchase required</span>
            <span className="inline-flex items-center gap-1.5 border-l border-[#ff8a00] px-3"><ShieldCheck size={13} className="text-[#ff7100]" />Provider verified</span>
            <span className="inline-flex items-center gap-1.5 border-l border-[#ff8a00] pl-3"><WalletCards size={13} className="text-[#ff7100]" />Track every reward</span>
          </div>
        </div>

        <span aria-hidden="true" className="pointer-events-none absolute left-[25%] top-0 h-[72px] w-[92px] bg-[radial-gradient(circle,#f8cdbb_3.5px,transparent_4px)] bg-[length:22px_22px] opacity-60" />
        <span aria-hidden="true" className="pointer-events-none absolute right-0 top-[44%] hidden h-[72px] w-[92px] bg-[radial-gradient(circle,#f8cdbb_3.5px,transparent_4px)] bg-[length:22px_22px] opacity-60 md:block" />
        <div
          className="relative z-0 h-[420px] w-full motion-safe:animate-fade-up motion-reduce:animate-none md:h-[490px] max-[700px]:mt-3 max-[620px]:h-[390px]"
          role="img"
          aria-label="WorkBitBD sample dashboard on a smartphone with a wallet and reward cards. Sample illustration only."
        >
          <div aria-hidden="true" className="absolute inset-[7%_-3%_8%] rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(255,149,51,0.28),rgba(255,221,186,0.2)_42%,transparent_72%)] blur-2xl" />
          <div aria-hidden="true" className="absolute bottom-[3%] left-[5%] z-[1] h-[48px] w-[91%] rounded-[50%] border border-[#ffd5a1] bg-gradient-to-b from-white via-[#fff8f1] to-[#ffe5ca] shadow-[0_15px_24px_-9px_rgba(200,88,12,0.42)]" />
          <div aria-hidden="true" className="absolute bottom-[1%] left-[7%] z-[1] h-[24px] w-[87%] rounded-[50%] border-2 border-[#ffc15e] bg-gradient-to-b from-[#fff9ee] to-[#ffd79a] shadow-[0_4px_12px_rgba(239,126,0,0.22)]" />
          <div aria-hidden="true" className="absolute left-[48%] top-[53%] z-[3] h-[39%] w-[112%] -translate-x-1/2 -translate-y-1/2 rotate-[-12deg] rounded-full border-[3px] border-[#ffd07b]/80 shadow-[0_0_24px_rgba(255,174,55,0.34)]" />
          <div aria-hidden="true" className="absolute left-[48%] top-[53%] z-[3] h-[29%] w-[88%] -translate-x-1/2 -translate-y-1/2 rotate-[16deg] rounded-full border-2 border-[#fff8e4]/90 shadow-[0_0_16px_rgba(255,244,218,0.8)]" />

          <div className="absolute right-[6%] top-[40%] z-[2] h-[440px] w-[238px] -translate-y-1/2 rotate-[6deg] rounded-[34px] border-[3px] border-[#292b2e] bg-gradient-to-br from-[#45484c] via-[#101113] to-[#303236] p-2 max-[850px]:right-[12%] max-[850px]:top-[46%] max-[850px]:h-[400px] max-[850px]:w-[210px] max-[620px]:right-[11%] max-[620px]:top-1/2 max-[620px]:h-[355px] max-[620px]:w-[190px]">
            <span className="absolute left-1/2 top-[9px] z-[2] h-[13px] w-[72px] -translate-x-1/2 rounded-b-[10px] bg-[#191a1c]" />
            <div className="h-full overflow-hidden rounded-[25px] bg-gradient-to-br from-[#fffdfa] to-[#fff6ef] px-3 pb-3 pt-[27px] text-[#252a2e]">
              <div className="mb-3 flex items-center justify-center gap-1.5 text-[13px] italic">
                <i className="grid size-[23px] place-items-center rounded-[7px] bg-gradient-to-br from-[#ff8a00] to-[#ff5b00] text-[15px] font-black not-italic text-white">W</i>
                <strong>WorkBit<span className="text-[#f36b00]">BD</span></strong>
              </div>
              <div className="grid gap-1 rounded-[15px] border border-[#f6e8df] bg-white p-3">
                <small className="text-[10px] text-[#737b80]">Your balance</small>
                <strong className="text-2xl tracking-tight">$25.50</strong>
                <span className="flex min-h-[30px] items-center justify-center gap-1 rounded-[9px] bg-gradient-to-r from-[#ff6b00] to-[#ff8a00] text-[10px] font-bold text-white">View details <ArrowUpRight size={14} /></span>
              </div>
              <div className="mb-1 mt-4 flex items-center justify-between text-[11px]">
                <strong>Available tasks</strong><span className="text-[9px] text-[#f36b00]">See all →</span>
              </div>
              <div className="grid min-h-[49px] grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-1.5 border-b border-[#f3ebe6]">
                <i className="flex size-8 shrink-0 items-center justify-center text-[#4b9bf5]"><Check size={18} /></i>
                <span className="grid gap-[3px]"><strong className="truncate text-[9px]">Complete Survey</strong><small className="text-[8px] text-[#82888c]">5 min</small></span>
                <b className="text-[9px] text-[#4d9d59]">+$1.50</b>
              </div>
              <div className="grid min-h-[49px] grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-1.5 border-b border-[#f3ebe6]">
                <i className="flex size-8 shrink-0 items-center justify-center text-[#fa7155]"><Play size={18} fill="currentColor" /></i>
                <span className="grid gap-[3px]"><strong className="truncate text-[9px]">Watch Video</strong><small className="text-[8px] text-[#82888c]">2 min</small></span>
                <b className="text-[9px] text-[#4d9d59]">+$0.75</b>
              </div>
              <div className="grid min-h-[49px] grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-1.5 border-b border-[#f3ebe6]">
                <i className="flex size-8 shrink-0 items-center justify-center text-[#45b995]"><Smartphone size={18} /></i>
                <span className="grid gap-[3px]"><strong className="truncate text-[9px]">Install App</strong><small className="text-[8px] text-[#82888c]">8 min</small></span>
                <b className="text-[9px] text-[#4d9d59]">+$2.00</b>
              </div>
            </div>
          </div>
          <div aria-hidden="true" className="absolute bottom-[30%] left-[16%] z-[2] h-[145px] w-[205px] rotate-[8deg] rounded-[27px] border-2 border-[#f05a00] bg-gradient-to-br from-[#ff9c18] via-[#ff7900] to-[#e95000] shadow-[0_18px_28px_-13px_rgba(148,52,0,0.65)] max-[850px]:left-[20%] max-[850px]:h-[122px] max-[850px]:w-[174px] max-[620px]:h-[104px] max-[620px]:w-[146px]">
            <span className="absolute inset-[8px] rounded-[20px] border-2 border-dashed border-[#ffd391]/75" />
          </div>
          <div id="hero-wallet-icon" aria-hidden="true" className="absolute bottom-[17%] left-[7%] z-[4] h-[174px] w-[254px] -rotate-[8deg] rounded-[30px] border-2 border-[#ffb84e] bg-gradient-to-br from-[#ff940b] via-[#ff7100] to-[#e94a00] shadow-[0_25px_38px_-16px_rgba(159,52,0,0.66),inset_0_2px_3px_rgba(255,255,255,0.45)] motion-safe:animate-float motion-reduce:animate-none max-[850px]:bottom-[15%] max-[850px]:left-[8%] max-[850px]:h-[145px] max-[850px]:w-[211px] max-[850px]:rounded-[26px] max-[620px]:bottom-[13%] max-[620px]:left-[7%] max-[620px]:h-[119px] max-[620px]:w-[173px] max-[620px]:rounded-[22px]">
            <span className="absolute inset-[9px] rounded-[23px] border-2 border-dashed border-[#ffd391]/75 max-[620px]:rounded-[16px]" />
            <span className="absolute left-[19%] top-[-16px] h-[30px] w-[64%] rounded-t-[18px] border-2 border-b-0 border-[#ffb94e] bg-gradient-to-b from-[#ff9d1c] to-[#f85b00] max-[620px]:top-[-12px] max-[620px]:h-[24px]" />
            <span className="absolute right-[-22px] top-[43%] h-[52px] w-[106px] rounded-r-[16px] border border-[#ffc35c] bg-gradient-to-r from-[#f45100] to-[#ff8b08] shadow-[4px_8px_12px_rgba(144,51,0,0.32)] max-[620px]:right-[-17px] max-[620px]:h-[42px] max-[620px]:w-[78px]" />
            <span className="absolute right-[23px] top-1/2 grid size-[46px] -translate-y-1/2 place-items-center rounded-full border-[5px] border-[#ffdb91] bg-gradient-to-br from-white via-[#e5e3df] to-[#a5a3a0] shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)] max-[620px]:right-[16px] max-[620px]:size-[36px] max-[620px]:border-4" />
            <Wallet className="absolute left-[14%] top-[32%] size-[38px] text-white/85 max-[620px]:size-[30px]" strokeWidth={1.8} />
          </div>
          <span aria-hidden="true" className="absolute left-[7%] top-[46%] z-[5] grid size-[56px] place-items-center rounded-full border-[3px] border-[#f4b51b] bg-[radial-gradient(circle_at_32%_28%,#fff5a8,#ffc72d_55%,#e89b00)] text-[#d28d00] shadow-[0_10px_18px_rgba(180,111,0,0.3)] motion-safe:animate-pulse max-[620px]:size-[42px]">
            <Coins size={34} strokeWidth={1.8} className="max-[620px]:size-[26px]" />
          </span>
          <span aria-hidden="true" className="absolute left-[44%] top-[31%] z-[5] grid size-[46px] place-items-center rounded-full border-2 border-[#e9aa06] bg-[radial-gradient(circle_at_32%_28%,#fff085,#ffc522_53%,#efa800)] text-[#d28d00] shadow-[0_8px_16px_rgba(180,111,0,0.24)] motion-safe:animate-pulse">
            <Coins size={28} strokeWidth={1.8} />
          </span>
          <span aria-hidden="true" className="absolute bottom-[16%] left-[51%] z-[5] grid size-[50px] place-items-center rounded-full border-2 border-[#e9aa06] bg-[radial-gradient(circle_at_32%_28%,#fff085,#ffc522_53%,#efa800)] text-[#d28d00] shadow-[0_8px_16px_rgba(180,111,0,0.24)] motion-safe:animate-pulse max-[620px]:size-[38px]">
            <Coins size={30} strokeWidth={1.8} className="max-[620px]:size-[23px]" />
          </span>
          <div className="absolute left-[-3%] top-[18%] z-[6] flex min-h-[58px] -rotate-[7deg] items-center gap-2 rounded-[15px] border border-white/80 bg-white/90 px-3 py-2 text-[#f36b00] shadow-[0_12px_28px_rgba(100,58,25,0.12)] backdrop-blur-md motion-safe:animate-float motion-safe:[animation-delay:500ms]">
            <TrendingUp size={32} /><strong className="text-xs text-[#303438] sm:text-sm">Earn More</strong>
          </div>
          <div className="absolute right-[-4%] top-[23%] z-[6] flex min-h-[58px] items-center gap-2 rounded-[15px] border border-white/80 bg-white/90 px-3 py-2 text-[#f36b00] shadow-[0_12px_28px_rgba(100,58,25,0.12)] backdrop-blur-md motion-safe:animate-float motion-safe:[animation-delay:1s]">
            <ShieldCheck size={32} /><strong className="text-xs text-[#303438] sm:text-sm">Secure &amp; Trusted</strong>
          </div>
          <div className="absolute bottom-[17%] right-[-4%] z-[6] flex min-h-[58px] items-center gap-2 rounded-[15px] border border-white/80 bg-white/90 px-3 py-2 text-[#f36b00] shadow-[0_12px_28px_rgba(100,58,25,0.12)] backdrop-blur-md motion-safe:animate-float motion-safe:[animation-delay:1.5s]">
            <Gift size={32} /><strong className="text-xs text-[#303438] sm:text-sm">Get Rewards</strong>
          </div>
        </div>
      </section>

      <section className="mx-auto my-16 w-[calc(100%-3rem)] max-w-[960px] rounded-full border border-white/90 bg-white/75 px-5 py-4 shadow-[0_14px_42px_rgba(74,49,32,0.1)] backdrop-blur-xl max-[620px]:w-[calc(100%-2rem)] max-[620px]:rounded-3xl">
        <div className="mt-0 grid grid-cols-3 max-[620px]:grid-cols-1">
          {statsError ? (
            <p className="col-span-full m-0 py-4 text-center text-sm text-red-600" role="status">{statsError}</p>
          ) : publicStats ? (
            publicStatItems.map(({ key, label, icon: Icon }) => (
              <Card className="mt-0 flex min-h-[72px] items-center border-0 border-r border-[#eadfd8] bg-transparent px-6 py-1 shadow-none last:border-r-0 max-[620px]:min-h-[68px] max-[620px]:border-r-0 max-[620px]:border-b max-[620px]:px-2 max-[620px]:last:border-b-0" key={key}>
                <div className="flex min-w-0 items-start gap-2">
                  <Icon className="mt-0.5 size-8 shrink-0 text-[#ff7100]" strokeWidth={2} aria-hidden="true" />
                  <div className="flex min-w-0 flex-col gap-1">
                    <strong className={`min-w-0 leading-tight text-[#303438] ${key === "trust" ? "text-base sm:text-lg" : "text-xl sm:text-2xl"}`}>
                      {key === "registered_users" ? formatStat(key) : key === "user_rating" ? "Not published" : "Provider verified"}
                    </strong>
                    <span className="text-sm text-[#747b80]">{label}</span>
                  </div>
                </div>
              </Card>
            ))
          ) : (
            publicStatItems.map(({ key, label }) => (
              <Card className="mt-0 flex min-h-[72px] items-center border-0 border-r border-[#eadfd8] bg-transparent px-6 py-1 shadow-none last:border-r-0 max-[620px]:min-h-[68px] max-[620px]:border-r-0 max-[620px]:border-b max-[620px]:px-2 max-[620px]:last:border-b-0" key={key} aria-hidden="true">
                <div className="flex items-start gap-2">
                  <Skeleton className="mt-0.5 size-8 shrink-0 rounded-full" />
                  <div className="flex min-w-0 flex-col gap-1">
                    <Skeleton className="h-5 w-14" />
                    <span className="text-sm text-[#747b80]">{label}</span>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      </section>

      <section className="w-full border-y border-[#f4e3d6] bg-[radial-gradient(ellipse_at_top_right,rgba(255,229,207,0.35),transparent_42%),linear-gradient(135deg,#fffdfb_0%,#fffbf7_100%)] py-16 sm:py-20" id="earning-packages">
        <div className="mx-auto w-full max-w-[1248px] px-5 sm:px-8">
          <div className="mb-5 flex items-end justify-between gap-5 max-[620px]:items-start max-[620px]:flex-col">
          <div className="max-w-[680px]">
            <span className="inline-flex rounded-full bg-[#fff0e4] px-3 py-1.5 text-xs font-extrabold tracking-wide text-[#f26500]">CHOOSE YOUR ACCESS</span>
            <h2 className="mb-1 mt-2 text-[clamp(1.875rem,3.2vw,2.625rem)] font-bold leading-tight tracking-tight text-[#303438]">Optional Packages</h2>
            <p className="m-0 text-[13px] leading-relaxed text-[#747b80]">Packages are optional. Offers and earnings depend on eligibility and provider confirmation.</p>
          </div>
          <Link className="shrink-0 text-xs font-bold text-[#ef6800] no-underline hover:underline" href="/packages">Package details <span aria-hidden="true">→</span></Link>
          </div>
          {packagesLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading earning packages">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <Card className="flex min-h-48 flex-col gap-4 border border-[#f1e6de] bg-white/90 p-4 shadow-none" key={item}>
                <Skeleton className="h-5 w-1/3" />
                <Skeleton className="h-10 w-1/2" />
                <Skeleton className="h-4 w-2/3" />
              </Card>
            ))}
          </div>
          ) : packagesError ? (
          <Alert className="border-red-200 bg-red-50 text-red-800" variant="destructive" role="alert">
            <AlertDescription>{packagesError}</AlertDescription>
          </Alert>
          ) : packages.length ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {packages.map((item, index) => {
              const Icon = packageIcons[index] ?? PackageCheck;
              return (
                <Card className="flex min-h-48 flex-col items-stretch rounded-xl border border-[#f1e6de] bg-white/90 p-4 shadow-none" key={item.code}>
                  <div className="mb-2 flex items-center gap-2">
                    <span className="flex size-12 shrink-0 items-center justify-center text-[#ff7100]" aria-hidden="true">
                      <Icon size={32} strokeWidth={2.2} />
                    </span>
                    <span className="ml-auto rounded-full bg-[#fff0e4] px-2 py-1 text-[10px] font-bold text-[#e96800]">
                      {formatDuration(item.duration_days)}
                    </span>
                  </div>
                  <p className="mb-0 mt-1 text-[10px] font-bold tracking-wide text-[#e96800]">{item.duration_days >= 730 ? "LONG-TERM ACCESS" : "GET STARTED"}</p>
                  <h3 className="mb-0 mt-1 text-lg font-bold text-[#303438] sm:text-xl">{item.name}</h3>
                  <div className="my-1 flex items-baseline gap-1">
                    <strong className="text-xl tracking-tight text-[#31363a]">{formatUsd(item.amount, { minimumFractionDigits: 0 })}</strong>
                    <span className="text-[11px] text-[#6c7479]">/{formatDuration(item.duration_days)}</span>
                  </div>
                  <p className="mb-2 mt-0 line-clamp-2 min-h-[30px] text-sm leading-relaxed text-[#687178]">
                    {item.description || "Time-limited access to eligible WorkBit earning features."}
                  </p>
                  <ul className="mb-3 mt-0 grid list-none gap-1 p-0 text-[11px] text-[#626b71]">
                    <li className="flex items-center gap-1.5"><Check size={18} className="text-[#ff7100]" />Admin-reviewed payment</li>
                    <li className="flex items-center gap-1.5"><Clock3 size={18} className="text-[#ff7100]" />{formatDuration(item.duration_days)} package term</li>
                  </ul>
                  <Button className="mt-auto min-h-[30px] rounded-lg px-3 text-[11px]" variant="default" asChild>
                    <Link href="/packages">View optional package <span aria-hidden="true">→</span></Link>
                  </Button>
                </Card>
              );
            })}
          </div>
          ) : (
          <div className="grid place-items-center gap-2 rounded-xl border border-orange-100 bg-white/80 p-8 text-center text-sm text-slate-600">
            <strong>No earning packages are available right now.</strong>
            <span>Please check back later.</span>
          </div>
          )}
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1248px] px-6 py-16 sm:py-20" id="how-it-works">
        <div className="mb-8 text-center">
          <span className="inline-flex rounded-full bg-[#fff0e4] px-3 py-1.5 text-xs font-extrabold tracking-wide text-[#f26500]">SIMPLE BY DESIGN</span>
          <h2 className="mb-1 mt-2 text-[clamp(1.875rem,3.2vw,2.625rem)] font-bold leading-tight tracking-tight text-[#303438]">From offer to verified reward</h2>
          <p className="m-0 text-[13px] leading-relaxed text-[#747b80]">Know what happens at each step, before you get started.</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ number, title, copy, icon: Icon }) => (
            <Card className="min-h-[148px] rounded-xl border border-[#f1e7e0] p-4 shadow-none" key={number}>
              <div className="flex items-center justify-between text-[#ff7100]">
                <span className="flex size-12 shrink-0 items-center justify-center" aria-hidden="true">
                  <Icon size={32} />
                </span>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#ff7100] text-sm font-extrabold text-white">{number}</span>
              </div>
              <h3 className="mb-1 mt-2.5 text-base font-bold text-[#303438] sm:text-lg">{title}</h3>
              <p className="m-0 text-sm leading-relaxed text-[#71797e]">{copy}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="w-full bg-[#fff8f2] py-16 sm:py-20" id="faq">
        <div className="mx-auto grid w-full max-w-[1248px] grid-cols-1 items-center gap-6 px-6 lg:grid-cols-2">
        <Card id="offers" className="relative flex min-h-[205px] items-center overflow-hidden rounded-[17px] border border-[#f5e4d7] bg-gradient-to-r from-[#fff0e2] via-[#fff8f1] to-white p-[22px] shadow-none">
          <div className="relative z-10 ml-auto w-2/3 max-[480px]:ml-0 max-[480px]:w-full">
            <span className="inline-flex rounded-full bg-white/70 px-3 py-1.5 text-xs font-extrabold tracking-wide text-[#f26500]">MORE WAYS TO EARN</span>
            <h2 className="mb-1 mt-2 text-[clamp(1.4rem,2.5vw,1.875rem)] font-bold leading-tight tracking-tight text-[#303438]">Offers to explore</h2>
            <p className="mb-3 mt-0 text-sm leading-relaxed text-[#70787d]">Find eligible tasks for your country and device, then track verified rewards in one place.</p>
            <Button variant="outline" className="min-h-[30px] rounded-full border-white bg-white px-3 text-[11px] text-[#e96700]" asChild>
              <Link href="/offers">Explore all offers <ArrowUpRight size={14} /></Link>
            </Button>
            <div className="mt-3 flex flex-wrap gap-3 text-[10px] text-[#737b80]">
              <Link className="inline-flex items-center gap-1 text-[#737b80] no-underline" href="/offers"><Smartphone size={18} className="text-[#ff7100]" />Apps</Link>
              <Link className="inline-flex items-center gap-1 text-[#737b80] no-underline" href="/offers"><Gamepad2 size={18} className="text-[#ff7100]" />Games</Link>
              <Link className="inline-flex items-center gap-1 text-[#737b80] no-underline" href="/offers"><Smile size={18} className="text-[#ff7100]" />Surveys</Link>
            </div>
          </div>
          <div aria-hidden="true" className="absolute bottom-3 left-[8%] flex size-[104px] rotate-[-5deg] items-center justify-center text-[#ff7100] max-[480px]:hidden">
            <Gift size={80} strokeWidth={1.55} />
          </div>
          <Coins aria-hidden="true" className="absolute bottom-4 left-[22%] rotate-[-8deg] text-[#e6a900] max-[480px]:hidden" size={54} strokeWidth={1.6} />
        </Card>
        <div className="min-w-0">
          <div className="mb-3">
            <span className="inline-flex rounded-full bg-[#fff0e4] px-3 py-1.5 text-xs font-extrabold tracking-wide text-[#f26500]">FREQUENTLY ASKED QUESTIONS</span>
            <h2 className="mb-0 mt-2 max-w-[400px] text-[clamp(1.4rem,2.4vw,1.875rem)] font-bold leading-tight tracking-tight text-[#303438]">Know what is pending. Know what is available.</h2>
          </div>
          <Accordion className="flex flex-col gap-0" type="single" collapsible>
            <AccordionItem className="border-0 border-b border-[#eee8e3] px-3" value="reward">
              <AccordionTrigger className="min-h-[42px] rounded-none border-0 bg-transparent py-3 text-left text-sm font-semibold text-[#464c50] shadow-none hover:bg-transparent sm:text-base">When does a reward appear?</AccordionTrigger>
              <AccordionContent className="pb-2 text-sm leading-relaxed text-[#737b80]">After a provider reports a conversion and it passes server-side validation, WorkBit records the reward decision. Some rewards may remain pending.</AccordionContent>
            </AccordionItem>
            <AccordionItem className="border-0 border-b border-[#eee8e3] px-3" value="eligibility">
              <AccordionTrigger className="min-h-[42px] rounded-none border-0 bg-transparent py-3 text-left text-sm font-semibold text-[#464c50] shadow-none hover:bg-transparent sm:text-base">Can every offer be completed?</AccordionTrigger>
              <AccordionContent className="pb-2 text-sm leading-relaxed text-[#737b80]">Availability and requirements vary by provider, country, and device. Review the offer details before starting.</AccordionContent>
            </AccordionItem>
            <AccordionItem className="border-0 border-b border-[#eee8e3] px-3" value="payment">
              <AccordionTrigger className="min-h-[42px] rounded-none border-0 bg-transparent py-3 text-left text-sm font-semibold text-[#464c50] shadow-none hover:bg-transparent sm:text-base">Does completing a task guarantee payment?</AccordionTrigger>
              <AccordionContent className="pb-2 text-sm leading-relaxed text-[#737b80]">No. The provider must confirm the conversion and the reward must satisfy the applicable policy.</AccordionContent>
            </AccordionItem>
            <AccordionItem className="border-0 border-b border-[#eee8e3] px-3" value="package">
              <AccordionTrigger className="min-h-[42px] rounded-none border-0 bg-transparent py-3 text-left text-sm font-semibold text-[#464c50] shadow-none hover:bg-transparent sm:text-base">Do I need to buy a package to start?</AccordionTrigger>
              <AccordionContent className="pb-2 text-sm leading-relaxed text-[#737b80]">No. You can explore and complete eligible provider offers without purchasing a package. Packages are optional.</AccordionContent>
            </AccordionItem>
            <AccordionItem className="border-0 border-b border-[#eee8e3] px-3" value="activity">
              <AccordionTrigger className="min-h-[42px] rounded-none border-0 bg-transparent py-3 text-left text-sm font-semibold text-[#464c50] shadow-none hover:bg-transparent sm:text-base">Where can I see reward activity?</AccordionTrigger>
              <AccordionContent className="pb-2 text-sm leading-relaxed text-[#737b80]">Sign in to view wallet balances, reward decisions, and ledger transactions associated with your account.</AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
        </div>
      </section>

      <AAdsBannerPlacement />

      <section id="live-offer-catalog" className="mx-auto w-full max-w-[1248px] px-6 py-16 sm:py-20">
        <div className="mb-5 flex items-end justify-between gap-5 max-[620px]:items-start max-[620px]:flex-col">
          <div>
            <span className="inline-flex rounded-full bg-[#fff0e4] px-3 py-1.5 text-xs font-extrabold tracking-wide text-[#f26500]">LIVE FROM THE CATALOG</span>
            <h2 className="mb-1 mt-2 text-[clamp(1.875rem,3.2vw,2.625rem)] font-bold leading-tight tracking-tight text-[#303438]">Offers to explore</h2>
            <p className="m-0 text-[13px] leading-relaxed text-[#747b80]">
              {catalogAccess === "guest"
                ? "Explore our offerwall partners. Sign in to see offers available to you."
                : "Live offers from enabled providers, tailored to your account and country."}
            </p>
          </div>
          {catalogAccess === "authenticated" && (
            <Link className="shrink-0 text-xs font-bold text-[#ef6800] no-underline hover:underline" href="/offers">Browse all offers →</Link>
          )}
        </div>
        {catalogLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading live offers">
            {[1, 2, 3].map((item) => <Card className="flex min-h-[150px] flex-col gap-4 border border-orange-100 p-5 shadow-none" key={item}><Skeleton className="h-5 w-2/3" /><Skeleton className="h-4 w-1/2" /></Card>)}
          </div>
        ) : catalogError ? (
          <Alert className="border-red-200 bg-red-50 text-red-800" variant="destructive" role="alert"><AlertDescription>{catalogError}</AlertDescription></Alert>
        ) : catalogAccess === "guest" ? (
          publicProviders.length ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visiblePublicProviders.map((provider) => (
                  <Card className="flex min-h-[170px] flex-col border border-[#f1e7e0] p-5 shadow-none" key={provider.id}>
                    <div className="flex items-center justify-between gap-3">
                      <span className="grid size-10 place-items-center rounded-xl bg-[#fff0e4] text-[#f26500]"><Coins size={19} aria-hidden="true" /></span>
                      <Badge className="uppercase tracking-wide" variant="outline">{provider.category}</Badge>
                    </div>
                    <h3 className="mb-1 mt-4 text-lg font-bold text-[#303438]">{provider.name}</h3>
                    <p className="m-0 text-sm leading-relaxed text-slate-600">{provider.description}</p>
                    <Link className="mt-auto pt-4 text-xs font-bold text-[#ef6800] no-underline hover:underline" href="/login">Sign in to explore →</Link>
                  </Card>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <p className="m-0 text-sm text-slate-600">Sign in to see offers available for your country and account.</p>
                <div className="flex items-center gap-2">
                  <Button variant="outline" asChild><Link href="/login">Login</Link></Button>
                  <Button asChild><Link href="/register">Create account <ArrowUpRight size={14} /></Link></Button>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-orange-100 bg-white/70 p-8 text-center text-sm text-slate-600">
              Offerwall partners are not available right now. Please check back later.
            </div>
          )
        ) : catalogOffers.length ? (
          <>
            {catalogWarning && <p className="mb-3 text-sm text-amber-700" role="status">{catalogWarning}</p>}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {catalogOffers.map((offer) => (
                <Card className="flex min-h-[190px] flex-col border border-[#f1e7e0] p-5 shadow-none" key={offer.id} asChild>
                  <Link className="text-inherit no-underline" href="/offers">
                    <div className="flex items-center justify-between gap-2">
                      <Badge className="self-start uppercase tracking-wide" variant="outline">{offer.category}</Badge>
                      <span className="text-xs font-medium text-slate-500">{offer.sourceName}</span>
                    </div>
                    <h3 className="mb-2 mt-4 text-lg font-bold sm:text-xl">{offer.title}</h3>
                    <p className="m-0 line-clamp-2 text-sm leading-relaxed text-slate-600 sm:text-base">{offer.description}</p>
                    <div className="mt-auto flex items-center justify-between pt-4 text-[11px] text-slate-500">
                      <span>{offer.estimatedMinutes ? `${offer.estimatedMinutes} min` : "See requirements"}</span>
                      <strong className="text-sm text-slate-800">
                        {offer.rewardUsd
                          ? `${offer.rewardIsMaximum ? "Up to " : ""}${formatUsd(offer.rewardUsd)}`
                          : "Reward varies"}
                      </strong>
                    </div>
                  </Link>
                </Card>
              ))}
            </div>
          </>
        ) : catalogWarning ? (
          <Alert className="border-amber-200 bg-amber-50 text-amber-900" role="status"><AlertDescription>{catalogWarning} Please try again later.</AlertDescription></Alert>
        ) : (
          <div className="grid place-items-center gap-2 rounded-xl border border-orange-100 p-8 text-center text-sm text-slate-600">
            <strong>No live offers are available for your account right now.</strong>
            <span>Offer availability depends on your country and provider eligibility.</span>
          </div>
        )}
      </section>

      <section className="w-full border-t border-[#f2e5da] bg-[linear-gradient(135deg,#fffaf6_0%,#fff4e9_100%)] py-16 sm:py-20" id="tutorials">
        <div className="mx-auto w-full max-w-[1248px] px-6">
          <div className="mb-6 text-center">
            <span className="inline-flex rounded-full bg-white/80 px-3 py-1.5 text-xs font-extrabold tracking-wide text-[#f26500]">OUR TUTORIALS</span>
            <h2 className="mb-1 mt-2 text-[clamp(1.875rem,3.2vw,2.625rem)] font-bold leading-tight tracking-tight text-[#303438]">Learn how WorkBit works</h2>
            <p className="m-0 text-sm leading-relaxed text-[#747b80]">Quick guides to help you get started and make the most of WorkBit.</p>
          </div>
          {tutorialVideosError ? (
            <p className="m-0 text-center text-sm text-red-700" role="alert">{tutorialVideosError}</p>
          ) : tutorialVideosLoading ? (
            <p className="m-0 text-center text-sm text-[#747b80]" role="status">Loading tutorials…</p>
          ) : tutorialVideos.length ? (
            <div className="flex flex-col gap-4 md:flex-row">
              {tutorialVideos.map((tutorial) => (
                <Card className="min-w-0 flex-1 overflow-hidden rounded-2xl border border-[#f0dfd2] bg-white p-3 shadow-[0_8px_24px_rgba(80,50,25,0.05)]" key={tutorial.id}>
                  <video className="aspect-video w-full rounded-xl bg-[#17191b] object-contain" src={tutorial.video_url} controls playsInline preload="metadata" aria-label={tutorial.title} />
                  <div className="px-1 pb-1 pt-3">
                    <h3 className="mb-1 mt-0 text-lg font-bold text-[#303438]">{tutorial.title}</h3>
                    <p className="m-0 line-clamp-2 min-h-[40px] text-sm leading-5 text-[#747b80]">{tutorial.description}</p>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <p className="m-0 text-center text-sm text-[#747b80]">Tutorial videos will appear here soon.</p>
          )}
        </div>
      </section>

      <footer className="w-full border-t border-[#f2e5da] bg-white">
        <div className="mx-auto w-full max-w-[1248px] px-6 py-16 sm:py-20">
        <div className="grid grid-cols-1 gap-7 border-b border-[#efdfd2] pb-6 sm:grid-cols-2 lg:grid-cols-[minmax(190px,1.5fr)_repeat(3,minmax(110px,.8fr))]">
          <div>
            <Link className="inline-flex items-center gap-2 font-extrabold tracking-tight text-[#292d31] no-underline" href="/">
              <i className="grid size-8 place-items-center rounded-lg bg-[#ff7100] text-sm not-italic text-white">W</i>
              <span className="text-xl">WorkBit</span>
            </Link>
            <p className="mb-3 mt-2 text-sm leading-relaxed text-[#737b80]">Work. Complete. Earn.<br />A clearer way to track provider-verified rewards.</p>
            <div className="flex gap-2" aria-label="Social channels">
              <span className="grid size-7 place-items-center rounded-full border border-[#ebe8e5] text-sm" role="img" aria-label="Facebook">f</span>
              <span className="grid size-7 place-items-center rounded-full border border-[#ebe8e5] text-xs" role="img" aria-label="YouTube">▶</span>
              <span className="grid size-7 place-items-center rounded-full border border-[#ebe8e5]" aria-label="Telegram"><Send size={15} /></span>
            </div>
          </div>
          <div className="flex flex-col gap-3 text-base text-[#6f777d]">
            <strong className="mb-1 text-base text-[#303438]">Explore</strong>
            <Link className="text-[#6f777d] no-underline hover:text-[#ef6800]" href="/offers">Browse offers</Link>
            <Link className="text-[#6f777d] no-underline hover:text-[#ef6800]" href="/trust">Trust center</Link>
            <Link className="text-[#6f777d] no-underline hover:text-[#ef6800]" href="/packages">Optional packages</Link>
            <a className="text-[#6f777d] no-underline hover:text-[#ef6800]" href="#how-it-works" onClick={(event) => navigateToSection(event, "how-it-works")}>How it works</a>
          </div>
          <div className="flex flex-col gap-3 text-base text-[#6f777d]">
            <strong className="mb-1 text-base text-[#303438]">Your account</strong>
            <Link className="text-[#6f777d] no-underline hover:text-[#ef6800]" href="/register">Create account</Link>
            <Link className="text-[#6f777d] no-underline hover:text-[#ef6800]" href="/login">Log in</Link>
            <a className="text-[#6f777d] no-underline hover:text-[#ef6800]" href="#faq" onClick={(event) => navigateToSection(event, "faq")}>FAQs</a>
          </div>
          <div className="flex flex-col gap-3 text-base text-[#6f777d]">
            <strong className="mb-1 text-base text-[#303438]">Policies</strong>
            <Link className="text-[#6f777d] no-underline hover:text-[#ef6800]" href="/terms">Terms of service</Link>
            <Link className="text-[#6f777d] no-underline hover:text-[#ef6800]" href="/privacy">Privacy policy</Link>
            <Link className="text-[#6f777d] no-underline hover:text-[#ef6800]" href="/reward-policy">Reward policy</Link>
            <Link className="text-[#6f777d] no-underline hover:text-[#ef6800]" href="/withdrawal-policy">Withdrawal policy</Link>
          </div>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3 pt-4 text-xs leading-relaxed text-[#747b80]">
          <small>Rewards depend on offer eligibility, provider validation, and applicable policy. No earnings are guaranteed.</small>
          <span>© {new Date().getFullYear()} WorkBit</span>
        </div>
        </div>
      </footer>
    </main>
  );
}
