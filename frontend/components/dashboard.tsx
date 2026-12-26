"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  CalendarCheck2,
  Check,
  PackageCheck,
  Share2,
  TrendingUp,
  UsersRound,
  WalletCards,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import { showToast } from "../lib/toast";
import { formatUsd, formatWbcFromUsd, WBC_VALUE_BDT } from "../lib/utils";
import { Shell, ShellUser, WALLET_UPDATED_EVENT } from "./shell";
import { Alert, AlertDescription } from "./ui/alert";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { MetricCardSkeletonGrid } from "./ui/page-skeleton";
import { Skeleton } from "./ui/skeleton";

type Amount = string | number;

type DashboardData = {
  available_balance: Amount;
  deposit_balance: Amount;
  earning_balance: Amount;
  package_active: boolean;
  package_purchase_status: string | null;
  pending_balance: Amount;
  lifetime_earned: Amount;
  lifetime_withdrawn: Amount;
  currency: string;
  withdrawal_summary: {
    usd_bdt_rate: Amount | null;
  };
  user: ShellUser & {
    id: string;
    referral_url: string;
  };
  stats: {
    referrals: number;
    active_referrals: number;
    daily_offers_completed: number;
    daily_offers_goal: number;
    daily_streak_days: number;
    today_earnings: Amount;
    week_earnings: Amount;
    month_earnings: Amount;
    referral_earnings: Amount;
    pending_referral_earnings: Amount;
  };
  earnings_chart: Array<{ date: string; amount: Amount }>;
};

function GettingStarted({ userId }: { userId: string }) {
  const [visible, setVisible] = useState(true);
  const [language, setLanguage] = useState<"en" | "bn">("en");

  useEffect(() => {
    setVisible(localStorage.getItem(`workbit-onboarding:${userId}`) !== "done");
  }, [userId]);

  if (!visible) return null;

  const copy = language === "bn"
    ? {
        eyebrow: "শুরু করার নির্দেশিকা",
        title: "WorkBit-এ শুরু করুন",
        steps: [
          ["১. অফার দেখুন", "আপনার দেশ ও ডিভাইসের জন্য উপলভ্য অফার বেছে নিন।"],
          ["২. শর্ত মেনে কাজ করুন", "শুরু করার আগে অফারের সব শর্ত পড়ুন।"],
          ["৩. যাচাইয়ের অপেক্ষা করুন", "প্রোভাইডার নিশ্চিত করলে তবেই রিওয়ার্ড যোগ হবে।"],
          ["৪. ব্যালেন্স ও উত্তোলন দেখুন", "ওয়ালেটে রিওয়ার্ডের অবস্থা এবং ন্যূনতম উত্তোলন দেখুন।"],
        ],
        note: "শুরু করতে কোনো প্যাকেজ কেনা বাধ্যতামূলক নয়। রিওয়ার্ড নিশ্চিত নয়।",
        language: "English",
        dismiss: "নির্দেশিকা বন্ধ করুন",
      }
    : {
        eyebrow: "GETTING STARTED",
        title: "Start earning on WorkBit",
        steps: [
          ["1. Browse offers", "Choose offers available for your country and device."],
          ["2. Follow the requirements", "Read every offer term before you begin."],
          ["3. Wait for verification", "Rewards are recorded after provider confirmation."],
          ["4. Track your wallet", "Check reward status and the minimum withdrawal."],
        ],
        note: "You do not need to buy a package to get started. Rewards are not guaranteed.",
        language: "বাংলা",
        dismiss: "Dismiss guide",
      };

  const localizedCopy = language === "bn"
    ? {
        eyebrow: "শুরু করার নির্দেশিকা",
        title: "WorkBit-এ শুরু করুন",
        steps: [
          ["১. অফার দেখুন", "আপনার দেশ ও ডিভাইসের জন্য উপলভ্য অফার বেছে নিন।"],
          ["২. শর্ত মেনে কাজ করুন", "শুরু করার আগে অফারের সব শর্ত পড়ে নিন।"],
          ["৩. যাচাইয়ের অপেক্ষা করুন", "প্রোভাইডার নিশ্চিত করার পরই রিওয়ার্ড যোগ হবে।"],
          ["৪. ব্যালেন্স ও উত্তোলন দেখুন", "ওয়ালেটে রিওয়ার্ডের অবস্থা এবং ন্যূনতম উত্তোলন দেখুন।"],
        ],
        note: "শুরু করতে কোনো প্যাকেজ কেনা বাধ্যতামূলক নয়। রিওয়ার্ড নিশ্চিত নয়।",
        language: "English",
        dismiss: "নির্দেশিকা বন্ধ করুন",
      }
    : { ...copy, language: "বাংলা" };

  const displayCopy = language === "bn"
    ? {
        eyebrow: "\u09b6\u09c1\u09b0\u09c1 \u0995\u09b0\u09be\u09b0 \u09a8\u09bf\u09b0\u09cd\u09a6\u09c7\u09b6\u09bf\u0995\u09be",
        title: "WorkBit-\u098f \u09b6\u09c1\u09b0\u09c1 \u0995\u09b0\u09c1\u09a8",
        steps: [
          ["\u09e7. \u0985\u09ab\u09be\u09b0 \u09a6\u09c7\u0996\u09c1\u09a8", "\u0986\u09aa\u09a8\u09be\u09b0 \u09a6\u09c7\u09b6 \u0993 \u09a1\u09bf\u09ad\u09be\u0987\u09b8\u09c7\u09b0 \u099c\u09a8\u09cd\u09af \u0989\u09aa\u09b2\u09ad\u09cd\u09af \u0985\u09ab\u09be\u09b0 \u09ac\u09c7\u099b\u09c7 \u09a8\u09bf\u09a8।"],
          ["\u09e8. \u09b6\u09b0\u09cd\u09a4 \u09ae\u09c7\u09a8\u09c7 \u0995\u09be\u099c \u0995\u09b0\u09c1\u09a8", "\u09b6\u09c1\u09b0\u09c1\u09b0 \u0986\u0997\u09c7 \u0985\u09ab\u09be\u09b0\u09c7\u09b0 \u09b8\u09ac \u09b6\u09b0\u09cd\u09a4 \u09aa\u09a1\u09bc\u09c7 \u09a8\u09bf\u09a8।"],
          ["\u09e9. \u09af\u09be\u099a\u09be\u0987\u09df\u09c7\u09b0 \u0985\u09aa\u09c7\u0995\u09cd\u09b7\u09be \u0995\u09b0\u09c1\u09a8", "\u09aa\u09cd\u09b0\u09cb\u09ad\u09be\u0987\u09a1\u09be\u09b0 \u09a8\u09bf\u09b6\u09cd\u099a\u09bf\u09a4 \u0995\u09b0\u09b2\u09c7\u0987 \u09b0\u09bf\u0993\u09df\u09be\u09b0\u09cd\u09a1 \u09af\u09cb\u0997 \u09b9\u09ac\u09c7।"],
          ["\u09ea. \u09ac\u09cd\u09af\u09be\u09b2\u09c7\u09a8\u09cd\u09b8 \u0993 \u0989\u09a4\u09cd\u09a4\u09cb\u09b2\u09a8 \u09a6\u09c7\u0996\u09c1\u09a8", "\u0993\u09df\u09be\u09b2\u09c7\u099f\u09c7 \u09b0\u09bf\u0993\u09df\u09be\u09b0\u09cd\u09a1\u09c7\u09b0 \u0985\u09ac\u09b8\u09cd\u09a5\u09be \u098f\u09ac\u0982 \u09a8\u09cd\u09af\u09c2\u09a8\u09a4\u09ae \u0989\u09a4\u09cd\u09a4\u09cb\u09b2\u09a8 \u09a6\u09c7\u0996\u09c1\u09a8।"],
        ],
        note: "\u09b6\u09c1\u09b0\u09c1 \u0995\u09b0\u09a4\u09c7 \u0995\u09cb\u09a8\u09cb \u09aa\u09cd\u09af\u09be\u0995\u09c7\u099c \u0995\u09c7\u09a8\u09be \u09ac\u09be\u09a7\u09cd\u09af\u09a4\u09be\u09ae\u09c2\u09b2\u0995 \u09a8\u09df। \u09b0\u09bf\u0993\u09df\u09be\u09b0\u09cd\u09a1 \u09a8\u09bf\u09b6\u09cd\u099a\u09bf\u09a4 \u09a8\u09df।",
        language: "English",
        dismiss: "\u09a8\u09bf\u09b0\u09cd\u09a6\u09c7\u09b6\u09bf\u0995\u09be \u09ac\u09a8\u09cd\u09a7 \u0995\u09b0\u09c1\u09a8",
      }
    : { ...localizedCopy, language: "\u09ac\u09be\u0982\u09b2\u09be" };

  return (
    <Card className="getting-started-card">
      <div className="getting-started-heading">
        <div><p className="eyebrow">{displayCopy.eyebrow}</p><h2>{displayCopy.title}</h2></div>
        <div className="getting-started-actions">
          <Button type="button" variant="outline" size="sm" onClick={() => setLanguage(language === "en" ? "bn" : "en")}>
            {displayCopy.language}
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label={displayCopy.dismiss} onClick={() => {
            localStorage.setItem(`workbit-onboarding:${userId}`, "done");
            setVisible(false);
          }}>
            <X size={17} />
          </Button>
        </div>
      </div>
      <ol className="getting-started-steps">
        {displayCopy.steps.map(([title, description]) => <li key={title}><span aria-hidden="true"><Check size={15} /></span><div><strong>{title}</strong><p>{description}</p></div></li>)}
      </ol>
      <p className="getting-started-note">{displayCopy.note}</p>
    </Card>
  );
}

function DailyChallenge({ completed, goal, streak }: { completed: number; goal: number; streak: number }) {
  const progress = Math.min(completed, goal);
  const complete = completed >= goal;
  return (
    <Card className="daily-challenge-card">
      <div className="daily-challenge-heading">
        <div><p className="eyebrow">DAILY CHALLENGE · UTC</p><h2>Get 3 offers verified today</h2></div>
        <div className="daily-challenge-summary"><strong>{progress}/{goal}</strong><span>{streak}-day streak</span></div>
      </div>
      <div className="daily-challenge-track" role="progressbar" aria-label="Daily verified offer progress" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={progress}>
        <span style={{ width: `${goal ? (progress / goal) * 100 : 0}%` }} />
      </div>
      <p>{complete ? "Challenge complete. Your verified activity badge is earned for today." : `${goal - progress} more provider-approved ${goal - progress === 1 ? "offer" : "offers"} to complete today’s challenge.`}</p>
    </Card>
  );
}

const ranges = [
  { label: "Today", days: 1 },
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
  { label: "90 days", days: 90 },
];

function money(value: Amount, usdBdtRate: Amount | null) {
  return formatWbcFromUsd(value, usdBdtRate) ?? formatUsd(value);
}

function dateLabel(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function DashboardSkeleton() {
  return (
    <div className="dashboard-skeleton" aria-label="Loading dashboard data" aria-busy="true">
      <div className="skeleton-heading"><Skeleton className="h-5 w-1/3" /><Skeleton className="h-8 w-1/2" /></div>
      <MetricCardSkeletonGrid count={4} />
      <div className="dashboard-loading-grid">
        <div className="panel skeleton"><div className="skeleton-bar" /><div className="skeleton-bar chart-skeleton" /></div>
        <div className="panel skeleton"><div className="skeleton-bar" /><div className="skeleton-bar chart-skeleton" /></div>
      </div>
    </div>
  );
}

function EarningsChart({
  points,
  usdBdtRate,
}: {
  points: DashboardData["earnings_chart"];
  usdBdtRate: Amount | null;
}) {
  const [range, setRange] = useState(30);
  const today = new Date().toISOString().slice(0, 10);
  const rangeStart = new Date(`${today}T00:00:00.000Z`);
  rangeStart.setUTCDate(rangeStart.getUTCDate() - range + 1);
  const firstDate = rangeStart.toISOString().slice(0, 10);
  const visible = points.filter((point) => point.date >= firstDate && point.date <= today);
  const values = visible.map((point) => Number(point.amount));
  const minimum = Math.min(...values, 0);
  const maximum = Math.max(...values, 0);
  const spread = maximum - minimum;
  const zeroY = spread > 0 ? 22 + (maximum / spread) * 136 : 158;
  const coordinates = values.map((value, index) => ({
    x: visible.length < 2 ? 310 : 12 + (index / (visible.length - 1)) * 596,
    y: spread > 0 ? zeroY - (value / spread) * 136 : 158,
  }));
  const line = coordinates.map((point) => `${point.x},${point.y}`).join(" ");
  const area =
    coordinates.length > 0
      ? `M ${coordinates[0].x},${zeroY} L ${coordinates.map((point) => `${point.x},${point.y}`).join(" L ")} L ${coordinates.at(-1)?.x},${zeroY} Z`
      : "";
  const total = visible.reduce((sum, point) => sum + Number(point.amount), 0);
  const hasActivity = values.some((value) => value !== 0);

  return (
    <Card className="panel earnings-panel" asChild><section aria-labelledby="earnings-heading">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">VERIFIED ACTIVITY</p>
          <h2 id="earnings-heading">Earnings overview</h2>
        </div>
        <strong className="chart-total">{money(total, usdBdtRate)}</strong>
      </div>
      <div className="range-tabs" role="group" aria-label="Earnings chart time range">
        {ranges.map((item) => (
          <Button
            variant={range === item.days ? "default" : "outline"}
            size="sm"
            type="button"
            className={range === item.days ? "selected" : ""}
            aria-pressed={range === item.days}
            key={item.days}
            onClick={() => setRange(item.days)}
          >
            {item.label}
          </Button>
        ))}
      </div>
      <svg
        className="earnings-chart"
        viewBox="0 0 620 180"
        role="img"
        aria-label={`Net reward activity for the last ${range} ${range === 1 ? "day" : "days"}. Total ${money(total, usdBdtRate)}.`}
        preserveAspectRatio="none"
      >
        {[24, 68, 112, 160].map((y) => (
          <line key={y} x1="0" x2="620" y1={y} y2={y} className="chart-gridline" />
        ))}
        <line x1="0" x2="620" y1={zeroY} y2={zeroY} className="chart-gridline" />
        {area && <path d={area} className="chart-area-fill" />}
        {coordinates.length === 0 && <line x1="12" x2="608" y1={zeroY} y2={zeroY} className="chart-line" />}
        {coordinates.length > 1 && <polyline points={line} className="chart-line" />}
        {coordinates.length === 1 && (
          <circle cx={coordinates[0].x} cy={coordinates[0].y} r="5" className="chart-point" />
        )}
      </svg>
      <div className="chart-dates" aria-hidden="true">
        <span>{visible[0] ? dateLabel(visible[0].date) : ""}</span>
        <span>{visible.at(-1) ? dateLabel(visible.at(-1)!.date) : ""}</span>
      </div>
      {!hasActivity && (
        <p className="chart-empty-note sr-only">No approved reward activity in this period. Pending rewards are shown separately.</p>
      )}
    </section></Card>
  );
}

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [referralMessage, setReferralMessage] = useState("");
  useEffect(() => {
    let active = true;
    async function refreshDashboard() {
      try {
        const result = await api<DashboardData>("/dashboard");
        if (!active) return;
        setData(result);
        setError("");
        setLoading(false);
      } catch (reason: unknown) {
        if (active) {
          setError(reason instanceof Error ? reason.message : "Your dashboard could not be loaded.");
          setLoading(false);
        }
      }
    }
    void refreshDashboard();
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") void refreshDashboard();
    };
    const timer = window.setInterval(refreshIfVisible, 10_000);
    window.addEventListener(WALLET_UPDATED_EVENT, refreshIfVisible);
    window.addEventListener("focus", refreshIfVisible);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener(WALLET_UPDATED_EVENT, refreshIfVisible);
      window.removeEventListener("focus", refreshIfVisible);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, []);

  const displayDate = useMemo(
    () => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(new Date()),
    [],
  );

  async function copyReferralLink() {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.user.referral_url);
      const message = "Referral link copied.";
      setReferralMessage(message);
      showToast({ title: "Referral link copied", description: message, variant: "success" });
    } catch {
      const message = "Clipboard access is unavailable. Select and copy the referral link.";
      setReferralMessage(message);
      showToast({ title: "Could not copy link", description: message, variant: "destructive" });
    }
  }

  async function shareReferralLink() {
    if (!data) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Join me on WorkBit",
          text: "Explore verified earning offers on WorkBit.",
          url: data.user.referral_url,
        });
        showToast({ title: "Referral link shared", description: "Your WorkBit referral link was shared.", variant: "success" });
      } catch (reason) {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        const message = "The referral link could not be shared from this device.";
        setReferralMessage(message);
        showToast({ title: "Could not share link", description: message, variant: "destructive" });
      }
      return;
    }
    await copyReferralLink();
  }

  if (loading) {
    return <Shell><DashboardSkeleton /></Shell>;
  }

  if (!data) {
    return (
      <Shell>
        <section className="dashboard-fatal-error" role="alert">
          <p className="eyebrow">ACCOUNT OVERVIEW</p>
          <h1>Dashboard unavailable</h1>
          <p>{error || "Your account summary could not be loaded."}</p>
          <Button className="primary" onClick={() => window.location.reload()} type="button">Try again</Button>
        </section>
      </Shell>
    );
  }

  const firstName = data.user.full_name.trim().split(/\s+/)[0] || "there";
  return (
    <Shell user={data.user}>
      <div className="dashboard-page">
        <header className="dashboard-welcome">
          <div className="welcome-copy">
            <p className="eyebrow">{displayDate}</p>
            <h1>{`Welcome back, ${firstName}`} <span aria-hidden="true">✦</span></h1>
            <p>Here’s your verified WorkBit activity at a glance.</p>
          </div>
          <div className="welcome-actions">
            <Button className="dashboard-cta start-here-cta" asChild>
              <Link href="/offers">
                Start here
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </Button>
            {!data.package_active &&
              data.user.email_verified &&
              data.user.status === "ACTIVE" &&
              data.package_purchase_status !== "PENDING" && (
              <Button className="dashboard-cta deposit-cta" variant="outline" asChild>
                <Link href="/packages">
                  <PackageCheck size={16} aria-hidden="true" />
                  Optional packages
                </Link>
              </Button>
            )}
            <Button className="dashboard-cta withdraw-cta" asChild>
              <Link href="/withdraw">
                <ArrowUpFromLine size={16} aria-hidden="true" />
                Withdraw
              </Link>
            </Button>
          </div>
          <div className="welcome-illustration" aria-hidden="true">
            <span className="welcome-spark welcome-spark-one" />
            <span className="welcome-spark welcome-spark-two" />
            <div className="welcome-coins">
              <span />
              <span />
              <span />
            </div>
            <div className="welcome-wallet">
              <span>W</span>
              <i />
            </div>
          </div>
        </header>

        {error && <Alert className="state error-state" variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert>}

        <div className="dashboard-section-heading">
          <div><p className="eyebrow">START HERE</p><h2>Understand your earning journey</h2></div>
        </div>
        <GettingStarted userId={data.user.id} />
        <DailyChallenge
          completed={data.stats.daily_offers_completed}
          goal={data.stats.daily_offers_goal}
          streak={data.stats.daily_streak_days}
        />

        <div className="dashboard-section-heading dashboard-section-heading-compact">
          <div><p className="eyebrow">YOUR MONEY</p><h2>Balance overview</h2></div>
        </div>
        <section className="dashboard-metrics" aria-label="Earnings and withdrawals">
          <Card className="dashboard-metric" asChild><article>
            <span className="metric-icon metric-tone-orange" aria-hidden="true"><WalletCards size={22} strokeWidth={1.8} /></span>
            <div className="metric-copy"><p>Earning balance</p>
            <h2>{money(data.earning_balance, data.withdrawal_summary.usd_bdt_rate)}</h2>
            <small>{data.withdrawal_summary.usd_bdt_rate ? `1 WBC = ৳${WBC_VALUE_BDT.toFixed(2)} · based on current withdrawal rate` : "WBC estimate unavailable until the USD/BDT rate is configured"}</small></div>
          </article></Card>
          <Card className="dashboard-metric" asChild><article>
            <span className="metric-icon metric-tone-blue" aria-hidden="true"><CalendarCheck2 size={22} strokeWidth={1.8} /></span>
            <div className="metric-copy"><p>Earned today</p>
            <h2>{money(data.stats.today_earnings, data.withdrawal_summary.usd_bdt_rate)}</h2>
            <small>Approved ledger credits</small></div>
          </article></Card>
          <Card className="dashboard-metric" asChild><article>
            <span className="metric-icon metric-tone-purple" aria-hidden="true"><TrendingUp size={22} strokeWidth={1.8} /></span>
            <div className="metric-copy"><p>Total earnings</p>
            <h2>{money(data.lifetime_earned, data.withdrawal_summary.usd_bdt_rate)}</h2>
            <small>Recorded by WorkBit</small></div>
          </article></Card>
          <Card className="dashboard-metric" asChild><article>
            <span className="metric-icon metric-tone-green" aria-hidden="true"><ArrowDownToLine size={22} strokeWidth={1.8} /></span>
            <div className="metric-copy"><p>Total withdrawn</p>
            <h2>{money(data.lifetime_withdrawn, data.withdrawal_summary.usd_bdt_rate)}</h2>
            <small>Completed wallet movements</small></div>
          </article></Card>
        </section>

        <div className="dashboard-section-heading dashboard-section-heading-compact">
          <div><p className="eyebrow">ACTIVITY & COMMUNITY</p><h2>Keep earning with confidence</h2></div>
        </div>
        <section className="dashboard-community-grid" aria-label="Referral and verified earnings">
          <Card className="panel referral-panel" asChild><article>
            <div className="panel-heading referral-panel-heading">
              <span className="referral-people-icon" aria-hidden="true"><UsersRound size={22} strokeWidth={2.2} /></span>
              <div className="referral-heading-copy"><p className="eyebrow">INVITE YOUR NETWORK</p><h2>Your referrals</h2></div>
              <span className="referral-emblem" aria-hidden="true"><TrendingUp size={17} strokeWidth={2.5} /></span>
            </div>
            <div className="referral-stats">
              <div><strong>{data.stats.referrals}</strong><span>Total referrals</span></div>
              <div><strong>{data.stats.active_referrals}</strong><span>Package members</span></div>
              <div><strong>{money(data.stats.referral_earnings, data.withdrawal_summary.usd_bdt_rate)}</strong><span>Referral income</span></div>
            </div>
            <Button className="share-button" variant="secondary" type="button" onClick={shareReferralLink}><Share2 size={15} aria-hidden="true" />Share invite <span aria-hidden="true">↗</span></Button>
            <Button className="referral-details-button" variant="link" asChild><Link href="/referrals">View referral details <ArrowRight size={16} aria-hidden="true" /></Link></Button>
            {referralMessage && <Alert className="inline-status" role="status"><AlertDescription>{referralMessage}</AlertDescription></Alert>}
          </article></Card>
          <EarningsChart points={data.earnings_chart} usdBdtRate={data.withdrawal_summary.usd_bdt_rate} />
        </section>
      </div>
    </Shell>
  );
}
