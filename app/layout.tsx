import type { Metadata, Viewport } from "next";
import { AppProviders, PageLandmark } from "@/components/providers";
import { IncidentBannerHost } from "@/components/IncidentBannerHost";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { ChartDeepLinkRestorer } from "@/components/dashboard/ChartDeepLink";
import "./globals.css";

const geistSans = { variable: "font-sans" };
const geistMono = { variable: "font-mono" };

export const metadata: Metadata = {
  title: "LumenMap",
  description:
    "Stellar network activity dashboard. Daily volume, active wallets, top dApps, and treemap analytics.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "LumenMap",
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0e14",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-canvas text-foreground">
        <AppProviders>
          <ServiceWorkerRegister />
          <ChartDeepLinkRestorer />
          <IncidentBannerHost />
          <PageLandmark>{children}</PageLandmark>
        </AppProviders>
      </body>
    </html>
  );
}
