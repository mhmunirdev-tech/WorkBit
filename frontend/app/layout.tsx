import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";

import { Toaster } from "@/components/ui/toaster";
import { AnalyticsTracker } from "@/components/analytics-tracker";
import { MonetagServiceWorkerCleanup } from "@/components/ads/providers/monetag/service-worker";
import { SiteContentProvider } from "@/components/site-content-provider";
import "./styles.css";
import "./dashboard.css";
import "./admin-console.css";
import "./site-content-admin.css";
import "./landing-modern.css";
import "./marketplace.css";
import "./fonts.css";
import "./brand-theme.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-plus-jakarta-sans",
});

export const metadata: Metadata = {
  title: "WorkBit | Work. Complete. Earn.",
  description: "A transparent marketplace for legitimate, provider-confirmed reward offers.",
  referrer: "no-referrer-when-downgrade",
  other: {
    "Takeads-verification": "50113fcf-8daf-47da-b679-26536a6944f6",
    "mitgo-verification": "c4f3a11a-562c-4640-836a-9fdfcad8008a",
    "offerwall-verification": "ow-b83eb7451b057e11c305",
    coinzilla: "896b0c141c35883782f9a8f44ee465e4",
    monetag: "a7f8446bddb7a130f150e5d42760058b",
    ...(process.env.NEXT_PUBLIC_PROFITON_DOMAIN_VERIFICATION?.trim()
      ? { "profiton-domain-verification": process.env.NEXT_PUBLIC_PROFITON_DOMAIN_VERIFICATION.trim() }
      : {}),
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className="scroll-smooth scroll-pt-20 motion-reduce:scroll-auto">
      <body id="workbit-app" className={`${inter.variable} ${plusJakartaSans.variable}`}>
        <SiteContentProvider>
          <Toaster />
          <AnalyticsTracker />
          <MonetagServiceWorkerCleanup />
          {children}
        </SiteContentProvider>
      </body>
    </html>
  );
}
