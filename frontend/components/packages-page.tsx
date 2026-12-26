"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, BadgeCheck, Clock3, Sparkles } from "lucide-react";
import { api } from "../lib/api";
import { useLiveRefresh } from "../lib/use-live-refresh";
import { showToast } from "../lib/toast";
import { formatUsd } from "../lib/utils";
import { Shell, WALLET_UPDATED_EVENT } from "./shell";
import { Alert, AlertDescription } from "./ui/alert";
import { Badge } from "./ui/badge";
import { Card } from "./ui/card";
import { Skeleton } from "./ui/skeleton";

type PackageOption = {
  code: string;
  name: string;
  description: string;
  amount: string;
  currency: string;
  payment_amount_bdt: string | null;
  duration_days: number;
};

type Purchase = {
  id: string;
  package_name: string;
  amount: string;
  currency: string;
  payment_amount_bdt: string | null;
  payment_method: "BKASH" | "NAGAD";
  payment_reference: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  admin_note: string | null;
};

type PackageCatalog = {
  packages: PackageOption[];
  usd_bdt_rate: string | null;
  package_active: boolean;
  package_expires_at: string | null;
  wallet_balance: string | null;
  deposit_balance: string | null;
  earning_balance: string | null;
  latest_purchase: Purchase | null;
};

function formatBdt(amount: string) {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

function PackagesContent() {
  const [catalog, setCatalog] = useState<PackageCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const previousPurchaseStatus = useRef<Purchase["status"] | null>(null);

  const refresh = useCallback(async () => {
    setError("");
    try {
      setCatalog(await api<PackageCatalog>("/packages"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Package information could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);
  useLiveRefresh(refresh, { eventName: WALLET_UPDATED_EVENT });

  const latest = catalog?.latest_purchase;
  const pending = latest?.status === "PENDING";

  useEffect(() => {
    if (!latest) return;
    let submittedPurchaseId: string | null = null;
    try {
      submittedPurchaseId = sessionStorage.getItem("workbit:pending-package-purchase");
    } catch {
      submittedPurchaseId = null;
    }
    if (
      latest.status === "APPROVED" &&
      (previousPurchaseStatus.current === "PENDING" || submittedPurchaseId === latest.id)
    ) {
      showToast({
        title: "Package activated",
        description: `${latest.package_name} is active and ready to use.`,
        variant: "success",
        kind: "package-activated",
      });
      try {
        sessionStorage.removeItem("workbit:pending-package-purchase");
      } catch {
        // Ignore storage failures; the status transition remains tracked in memory.
      }
    }
    previousPurchaseStatus.current = latest.status;
  }, [latest]);

  return (
    <main className="package-page package-catalog-page">
      <header className="package-page-header package-catalog-heading">
        <div>
          <p className="eyebrow">WORKBIT / EARNING</p>
          <h1>Optional packages</h1>
          <p>You can complete eligible offers without buying a package. Package payments are optional and activate only after admin approval.</p>
        </div>
      </header>

      {error && <Alert className="state error-state" variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert>}
      {loading ? (
        <div className="package-loading-content" aria-label="Loading package options" aria-busy="true">
          <div className="package-catalog-intro" aria-hidden="true">
            <div><Skeleton className="h-6 w-48" /><Skeleton className="mt-2 h-4 w-72" /></div>
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="package-plan-grid">
            {[0, 1, 2].map((item) => (
              <Card className="package-plan-card" aria-hidden="true" key={item}>
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-6 w-36" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="mt-4 h-8 w-32" />
                <Skeleton className="mt-auto h-10 w-full" />
              </Card>
            ))}
          </div>
        </div>
      ) : catalog && (
        <>
          {pending ? (
            <Card className="panel package-status-card">
              <Badge variant="outline"><Clock3 size={13} /> PAYMENT UNDER REVIEW</Badge>
              <h2>{latest.package_name} · {formatUsd(latest.amount)}</h2>
              <p>We received your {latest.payment_method} payment reference <strong>{latest.payment_reference}</strong>. Your package will activate after approval.</p>
              {latest.payment_amount_bdt && <p>Submitted payment amount: <strong>{formatBdt(latest.payment_amount_bdt)}</strong></p>}
            </Card>
          ) : (
            <>
              {catalog.package_active && (
                <Alert className="package-active-alert" role="status">
                  <AlertDescription>
                    <BadgeCheck size={17} /> Your package is active
                    {catalog.package_expires_at && <> until <strong>{new Date(catalog.package_expires_at).toLocaleDateString()}</strong></>}. You can select a package below to renew.
                  </AlertDescription>
                </Alert>
              )}
              {latest?.status === "REJECTED" && (
                <Alert className="state error-state" role="status">
                  <AlertDescription>Your last payment was not approved.{latest.admin_note ? ` ${latest.admin_note}` : ""} You can select a package and submit a new payment.</AlertDescription>
                </Alert>
              )}
              <section className="package-catalog" aria-label="Available earning packages">
                <div className="package-catalog-intro">
                  <div>
                    <h2>Available packages</h2>
                    <p>Every plan gives you full access to earning offers for its duration.</p>
                  </div>
                  <span>{catalog.packages.length} {catalog.packages.length === 1 ? "plan" : "plans"}</span>
                </div>
                <div className="package-plan-grid">
                  {catalog.packages.map((item) => (
                    <Link
                      className="package-plan-card"
                      href={`/deposit?package=${encodeURIComponent(item.code)}`}
                      key={item.code}
                      aria-label={`Choose ${item.name} package`}
                    >
                      <div className="package-plan-header">
                        <span className="package-plan-label">{item.duration_days >= 365 ? "BEST FOR LONG-TERM" : "GET STARTED"}</span>
                        <span className="package-plan-icon-wrap" aria-hidden="true"><Sparkles size={16} /></span>
                      </div>
                      <strong>{item.name}</strong>
                      <span className="package-plan-price">
                        <b>{formatUsd(item.amount)}</b>
                        <small>one-time</small>
                      </span>
                      {item.payment_amount_bdt && (
                        <span className="package-plan-payment">Pay {formatBdt(item.payment_amount_bdt)} via bKash or Nagad</span>
                      )}
                      <span className="package-plan-description">{item.description || "Full access to earning offers."}</span>
                      <span className="package-plan-duration"><Clock3 size={15} /> {item.duration_days} days of access</span>
                      <span className="package-plan-cta">Choose package <ArrowRight size={16} /></span>
                    </Link>
                  ))}
                </div>
              </section>
            </>
          )}
        </>
      )}
    </main>
  );
}

export function PackagesPage() {
  return <Shell><PackagesContent /></Shell>;
}
