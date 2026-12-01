import type { Metadata } from "next";

import { Toaster } from "@/components/ui/toaster";
import { AnalyticsTracker } from "@/components/analytics-tracker";
import { LegacyAdServiceWorkerCleanup } from "@/components/legacy-ad-cleanup";
import "./styles.css";
import "./dashboard.css";
import "./admin-console.css";
import "./landing-modern.css";
import "./marketplace.css";

export const metadata: Metadata = {
  title: "WorkBit | Account and wallet management",
  description: "Manage your WorkBit account, wallet, and activity.",
  referrer: "no-referrer-when-downgrade",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Toaster />
        <AnalyticsTracker />
        <LegacyAdServiceWorkerCleanup />
        {children}
      </body>
    </html>
  );
}
