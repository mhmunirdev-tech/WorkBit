"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowDownToLine, Clock3, Coins, PackageCheck, TrendingUp, WalletCards } from "lucide-react";
import { api } from "../lib/api";
import { useLiveRefresh } from "../lib/use-live-refresh";
import { formatUsd, formatWbcFromUsd, WBC_VALUE_BDT } from "../lib/utils";
import { Shell, WALLET_UPDATED_EVENT } from "./shell";
import { Alert, AlertDescription } from "./ui/alert";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { MetricCardSkeletonGrid } from "./ui/page-skeleton";
import { Skeleton } from "./ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { WithdrawalPage } from "./withdrawals";

type Wallet = {
  available_balance: string;
  deposit_balance: string;
  earning_balance: string;
  package_active: boolean;
  can_deposit: boolean;
  pending_balance: string;
  lifetime_earned: string;
  lifetime_withdrawn: string;
  currency: string;
  usd_bdt_rate: string | null;
};
type Transaction = {
  id: string;
  type: string;
  amount: string;
  currency: string;
  status: string;
  description: string;
  created_at: string;
};
type Reward = {
  id: string;
  conversion_id: string;
  provider_payout: string;
  user_reward: string;
  currency: string;
  status: string;
  created_at: string;
};

function amount(value: string) {
  const numericValue = Number(value);
  const maximumFractionDigits =
    Math.abs(numericValue) > 0 && Math.abs(numericValue) < 0.01 ? 8 : 2;
  return formatUsd(value, { maximumFractionDigits });
}

function balanceAmount(value: string, rate: string | null) {
  return formatWbcFromUsd(value, rate) ?? formatUsd(value);
}

function useAccountData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      setData(await api<T>(path));
      setError("");
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "Account data could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    void refresh();
  }, [refresh]);
  useLiveRefresh(refresh, { eventName: WALLET_UPDATED_EVENT });

  return { data, loading, error };
}

function WalletLoadingSkeleton() {
  return (
    <div className="account-loading-layout grid gap-4" aria-label="Loading wallet overview" aria-busy="true">
      <MetricCardSkeletonGrid count={6} className="stats" />
      <Card className="panel reward-list" aria-hidden="true">
        <div className="panel-head">
          <div><Skeleton className="h-5 w-40" /><Skeleton className="mt-2 h-4 w-56" /></div>
          <Skeleton className="h-4 w-16" />
        </div>
        <div className="mt-3">
          {Array.from({ length: 3 }, (_, index) => (
            <article className="reward-row flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" key={index}>
              <div className="grid gap-2"><Skeleton className="h-4 w-44" /><Skeleton className="h-3 w-28" /></div>
              <Skeleton className="h-6 w-20" />
            </article>
          ))}
        </div>
      </Card>
      <Card className="panel wallet-note" aria-hidden="true">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="mt-4 h-4 w-full" />
        <Skeleton className="mt-2 h-4 w-5/6" />
        <Skeleton className="mt-2 h-4 w-2/3" />
      </Card>
    </div>
  );
}

function TransactionsLoadingSkeleton() {
  return (
    <Card className="panel table-panel" aria-label="Loading transactions" aria-busy="true">
      <Table className="ledger-table">
        <TableHeader>
          <TableRow className="ledger-heading">
            <TableHead>Transaction</TableHead>
            <TableHead>Amount (WBC)</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Created</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody aria-hidden="true">
          {Array.from({ length: 5 }, (_, index) => (
            <TableRow className="ledger-row" key={index}>
              <TableCell><Skeleton className="h-4 w-40" /><Skeleton className="mt-2 h-3 w-28" /></TableCell>
              <TableCell><Skeleton className="h-4 w-20" /></TableCell>
              <TableCell><Skeleton className="h-5 w-16" /></TableCell>
              <TableCell><Skeleton className="h-4 w-32" /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

function RewardsLoadingSkeleton() {
  return (
    <Card className="panel reward-list" aria-label="Loading reward history" aria-busy="true">
      {Array.from({ length: 5 }, (_, index) => (
        <article className="reward-row" aria-hidden="true" key={index}>
          <div className="grid gap-2"><Skeleton className="h-5 w-32" /><Skeleton className="h-3 w-48" /></div>
          <Skeleton className="h-6 w-20" />
        </article>
      ))}
    </Card>
  );
}

function PageState({ loading, loadingContent, error, empty, children }: { loading: boolean; loadingContent: React.ReactNode; error: string; empty: boolean; children: React.ReactNode }) {
  if (loading) return loadingContent;
  if (error) return <Alert className="state error-state" variant="destructive" role="alert"><AlertDescription>{error} <Link href="/login">Sign in</Link></AlertDescription></Alert>;
  if (empty) return <Card className="panel empty"><strong>No records yet</strong><span>Validated account activity will appear here when it exists.</span></Card>;
  return <>{children}</>;
}

export function WalletPage() {
  const { data, loading, error } = useAccountData<Wallet>("/wallet");
  const {
    data: transactions,
    loading: transactionsLoading,
    error: transactionsError,
  } = useAccountData<Transaction[]>("/wallet/transactions");
  const recentRewards = (transactions ?? [])
    .filter((item) => item.type.startsWith("OFFER_REWARD"))
    .slice(0, 5);
  const metrics = data ? [
    { title: "Available balance", value: data.available_balance, note: "Ready to use or withdraw", icon: <WalletCards size={20} />, tone: "orange" },
    { title: "Deposit balance", value: data.deposit_balance, note: "Package purchases only", icon: <PackageCheck size={20} />, tone: "blue" },
    { title: "Earning balance", value: data.earning_balance, note: "Withdrawable or usable for packages", icon: <TrendingUp size={20} />, tone: "purple" },
    { title: "Pending rewards", value: data.pending_balance, note: "Awaiting provider confirmation", icon: <Clock3 size={20} />, tone: "green" },
    { title: "Total earned", value: data.lifetime_earned, note: "Ledger-recorded", icon: <Coins size={20} />, tone: "orange" },
    { title: "Total withdrawn", value: data.lifetime_withdrawn, note: "Completed withdrawals", icon: <ArrowDownToLine size={20} />, tone: "blue" },
  ] : [];

  return <Shell><div className="wallet-page"><header className="top"><div><p className="eyebrow">YOUR WALLET</p><h1>Wallet overview</h1><p className="muted">Earning balance can be withdrawn. To buy a package, choose it first and pay its listed price by bKash or Nagad.</p></div><div className="welcome-actions">{data?.can_deposit && <Button className="dashboard-cta deposit-cta" variant="outline" asChild><Link href="/packages">Choose a package</Link></Button>}<Button className="dashboard-cta withdraw-cta" asChild><Link href="/withdraw">Withdraw</Link></Button><Button className="primary dashboard-cta" asChild><Link href="/transactions">View transactions</Link></Button></div></header>
    <PageState loading={loading} loadingContent={<WalletLoadingSkeleton />} error={error} empty={!data}>{data && <><section className="stats">
      {metrics.map(({ title, value, note, icon, tone }) => <Card className="stat dashboard-metric" asChild key={title}><article>
        <span className={`metric-icon metric-tone-${tone}`} aria-hidden="true">{icon}</span>
        <div className="metric-copy"><p>{title}</p><h2>{balanceAmount(value, data.usd_bdt_rate)}</h2><small>{note}</small></div>
      </article></Card>)}
    </section>
    <Card className="panel reward-list wallet-recent-rewards">
      <div className="panel-head">
        <div>
          <h2>Recent rewards</h2>
          <p>See each offer reward and its WBC equivalent.</p>
        </div>
        <Link href="/transactions">View all</Link>
      </div>
      {transactionsError ? (
        <Alert className="state error-state" variant="destructive" role="alert">
          <AlertDescription>{transactionsError}</AlertDescription>
        </Alert>
      ) : transactionsLoading ? (
        <div className="mt-3 grid gap-2" aria-label="Loading recent rewards" aria-busy="true">
          {Array.from({ length: 3 }, (_, index) => (
            <article className="reward-row flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" aria-hidden="true" key={index}>
              <div className="grid gap-2"><Skeleton className="h-4 w-44" /><Skeleton className="h-3 w-28" /></div>
              <Skeleton className="h-6 w-20" />
            </article>
          ))}
        </div>
      ) : recentRewards.length ? (
        <div className="mt-3">
          {recentRewards.map((item) => (
            <article className="reward-row flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" key={item.id}>
              <div>
                <strong>{item.description || "Offer reward"}</strong>
                <small className="block">{formatWbcFromUsd(item.amount, data.usd_bdt_rate) ?? "WBC conversion unavailable"}</small>
                <small className="block">{new Date(item.created_at).toLocaleString()}</small>
              </div>
              <Badge className="status-badge self-start sm:self-auto" variant="outline">{item.status}</Badge>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">Your offer reward activity will appear here.</p>
      )}
    </Card>
    <Card className="panel wallet-note"><h2>How your wallet works</h2><p><strong>1 WBC = ৳{WBC_VALUE_BDT.toFixed(2)}.</strong> Your WBC balance is the BDT equivalent of your USD wallet, calculated using the current USD/BDT withdrawal rate and the WBC value above. Your underlying wallet and ledger remain in USD, so the displayed WBC amount can change when the admin exchange rate changes. Approved deposits can only be used for earning packages and are not withdrawable. Approved earnings can be withdrawn or used for a package. Each package stays active for the duration shown in the package catalog when you purchase it.</p><Link href="/rewards">Review reward decisions →</Link></Card></>}</PageState>
    <WithdrawalPage embedded />
  </div></Shell>;
}

export function TransactionsPage() {
  const { data, loading, error } = useAccountData<Transaction[]>("/wallet/transactions");
  const { data: wallet } = useAccountData<Wallet>("/wallet");
  return <Shell><header className="top"><div><p className="eyebrow">WALLET LEDGER</p><h1>Earnings history</h1><p className="muted">Append-only records of wallet activity. Amounts are shown as WBC equivalents using the current exchange rate; the underlying ledger remains in USD.</p></div></header>
    <PageState loading={loading} loadingContent={<TransactionsLoadingSkeleton />} error={error} empty={!data?.length}>{data && data.length > 0 && <Card className="panel table-panel"><Table className="ledger-table" aria-label="Wallet transactions"><TableHeader><TableRow className="ledger-heading"><TableHead>Transaction</TableHead><TableHead>Amount (WBC)</TableHead><TableHead>Status</TableHead><TableHead>Created</TableHead></TableRow></TableHeader><TableBody>{data.map((item) => {
      const displayedAmount = formatWbcFromUsd(item.amount, wallet?.usd_bdt_rate) ?? "WBC conversion unavailable";
      return <TableRow className="ledger-row" key={item.id}><TableCell><strong>{item.description || item.type.replaceAll("_", " ")}</strong><small>{item.type.replaceAll("_", " ")}</small></TableCell><TableCell><strong>{displayedAmount}</strong></TableCell><TableCell><Badge className="status-badge" variant="outline">{item.status}</Badge></TableCell><TableCell><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time></TableCell></TableRow>;
    })}</TableBody></Table></Card>}</PageState>
  </Shell>;
}

export function RewardsPage() {
  const { data, loading, error } = useAccountData<Reward[]>("/rewards");
  const { data: wallet } = useAccountData<Wallet>("/wallet");
  return <Shell><header className="top"><div><p className="eyebrow">REWARD HISTORY</p><h1>Your rewards</h1><p className="muted">Verified provider rewards are shown as WBC equivalents at the current USD/BDT rate. Provider payout amounts and the underlying wallet ledger remain in USD.</p></div></header>
    <PageState loading={loading} loadingContent={<RewardsLoadingSkeleton />} error={error} empty={!data?.length}>{data && data.length > 0 && <Card className="panel reward-list">{data.map((item) => <article className="reward-row" key={item.id}><div><strong>{formatWbcFromUsd(item.user_reward, wallet?.usd_bdt_rate) ?? amount(item.user_reward)}</strong><small>Provider payout {amount(item.provider_payout)} · {new Date(item.created_at).toLocaleString()}</small></div><Badge className="status-badge" variant="outline">{item.status}</Badge></article>)}</Card>}</PageState>
  </Shell>;
}
