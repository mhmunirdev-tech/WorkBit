"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Clock3, Copy, PackageCheck, Share2, TrendingUp, UsersRound } from "lucide-react";
import Link from "next/link";
import { api } from "../lib/api";
import { showToast } from "../lib/toast";
import { formatUsd, formatWbcFromUsd } from "../lib/utils";
import { Shell, ShellUser } from "./shell";
import { Alert, AlertDescription } from "./ui/alert";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Input } from "./ui/input";
import { MetricCardSkeletonGrid } from "./ui/page-skeleton";
import { Skeleton } from "./ui/skeleton";

type ReferralData = {
  currency: string;
  withdrawal_summary: { usd_bdt_rate: number | string | null };
  user: ShellUser & { referral_url: string };
  stats: {
    referrals: number;
    active_referrals: number;
    referral_earnings: number | string;
    pending_referral_earnings: number | string;
  };
};

function referralAmount(amount: number | string, rate: number | string | null) {
  return formatWbcFromUsd(amount, rate) ?? formatUsd(amount);
}

export function ReferralsPage() {
  const [data, setData] = useState<ReferralData | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    api<ReferralData>("/dashboard")
      .then((result) => { if (active) setData(result); })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Referral information could not be loaded.");
      });
    return () => { active = false; };
  }, []);

  async function copyLink() {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.user.referral_url);
      setCopied(true);
      showToast({ title: "Referral link copied", description: "Share it with someone who may be interested in WorkBit.", variant: "success" });
    } catch {
      showToast({ title: "Could not copy link", description: "Select the link and copy it manually.", variant: "destructive" });
    }
  }

  async function shareLink() {
    if (!data) return;
    if (!navigator.share) {
      await copyLink();
      return;
    }
    try {
      await navigator.share({
        title: "Join me on WorkBit",
        text: "Explore provider-verified offers on WorkBit. No package purchase is required to start.",
        url: data.user.referral_url,
      });
    } catch (reason) {
      if (!(reason instanceof DOMException && reason.name === "AbortError")) {
        showToast({ title: "Could not share link", description: "Try copying the referral link instead.", variant: "destructive" });
      }
    }
  }

  const showLoadingSkeleton = !data && !error;

  return (
    <Shell user={data?.user}>
      <header className="top">
        <div><p className="eyebrow">INVITE YOUR NETWORK</p><h1>Referrals</h1><p className="muted">Share your link and see how referral rewards work.</p></div>
        <Button variant="outline" asChild><Link href="/dashboard"><ArrowLeft size={15} /> Dashboard</Link></Button>
      </header>
      {error && <Alert className="state error-state" variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      {showLoadingSkeleton && (
        <div className="referrals-page-grid" aria-label="Loading referral information" aria-busy="true">
          <Card className="panel referral-share-panel" aria-hidden="true">
            <Skeleton className="h-12 w-12 rounded-xl" />
            <Skeleton className="mt-4 h-6 w-52" />
            <Skeleton className="mt-2 h-4 w-full" />
            <Skeleton className="mt-5 h-4 w-28" />
            <Skeleton className="mt-2 h-11 w-full" />
            <Skeleton className="mt-3 h-10 w-36" />
          </Card>
          <Card className="panel" aria-hidden="true">
            <Skeleton className="h-3 w-36" />
            <Skeleton className="mt-3 h-6 w-48" />
            <Skeleton className="mt-3 h-4 w-full" />
            {[0, 1, 2].map((item) => (
              <div className="mt-4 flex items-center gap-3" key={item}>
                <Skeleton className="h-6 w-12" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </Card>
          <MetricCardSkeletonGrid count={4} className="referral-stats referrals-page-stats" />
        </div>
      )}
      {data && (
        <div className="referrals-page-grid">
          <Card className="panel referral-share-panel">
            <span className="referrals-icon"><UsersRound size={22} /></span>
            <h2>Invite someone to WorkBit</h2>
            <p>They can create an account and explore eligible offers without buying an earning package.</p>
            <label className="referral-link-label" htmlFor="dedicated-referral-link">Your referral link</label>
            <div className="referral-link-row">
              <Input id="dedicated-referral-link" readOnly value={data.user.referral_url} onFocus={(event) => event.currentTarget.select()} />
              <Button type="button" variant="outline" onClick={() => void copyLink()}><Copy size={15} /> {copied ? "Copied" : "Copy"}</Button>
            </div>
            <Button className="share-button" type="button" onClick={() => void shareLink()}><Share2 size={16} /> Share invite</Button>
          </Card>
          <Card className="panel">
            <p className="eyebrow">REFERRAL REWARDS</p>
            <h2>Clear reward conditions</h2>
            <p>Referral commissions are based on a referred member’s approved package payments—not offer completions.</p>
            <ul className="referral-terms-list">
              <li><strong>20%</strong><span>of the first package payment after admin approval</span></li>
              <li><strong>5%</strong><span>of each later package payment after admin approval</span></li>
              <li><strong>5%</strong><span>of a referred marketplace product order after successful delivery</span></li>
            </ul>
            <p className="muted">Package purchase is optional for earning from eligible offers. Product affiliate rewards are converted to your USD wallet using the current exchange rate and appear as WBC in your ledger.</p>
          </Card>
          <section className="referral-stats referrals-page-stats" aria-label="Referral summary">
            <Card className="dashboard-metric" asChild><article><span className="metric-icon metric-tone-orange" aria-hidden="true"><UsersRound size={20} /></span><div className="metric-copy"><p>Total referrals</p><h2>{data.stats.referrals}</h2><small>Accounts using your invite link</small></div></article></Card>
            <Card className="dashboard-metric" asChild><article><span className="metric-icon metric-tone-blue" aria-hidden="true"><PackageCheck size={20} /></span><div className="metric-copy"><p>Package members</p><h2>{data.stats.active_referrals}</h2><small>Active referred members with an approved package</small></div></article></Card>
            <Card className="dashboard-metric" asChild><article><span className="metric-icon metric-tone-purple" aria-hidden="true"><TrendingUp size={20} /></span><div className="metric-copy"><p>Referral income</p><h2>{referralAmount(data.stats.referral_earnings, data.withdrawal_summary.usd_bdt_rate)}</h2><small>Approved wallet credits</small></div></article></Card>
            <Card className="dashboard-metric" asChild><article><span className="metric-icon metric-tone-green" aria-hidden="true"><Clock3 size={20} /></span><div className="metric-copy"><p>Pending referral income</p><h2>{referralAmount(data.stats.pending_referral_earnings, data.withdrawal_summary.usd_bdt_rate)}</h2><small>Awaiting approval, if any</small></div></article></Card>
          </section>
        </div>
      )}
    </Shell>
  );
}
