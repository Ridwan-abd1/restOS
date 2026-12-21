import type { Metadata } from "next";
import "./globals.css";

import Navbar from "@/components/navbar";
import AccessGuard from "@/components/access-guard";
import { DeliveryAlert } from "@/components/delivery-alert";
import { I18nProvider } from "@/lib/i18n/use-i18n";
import { THEME_BOOTSTRAP_SCRIPT } from "@/lib/theme";
import Script from "next/script";

export const metadata: Metadata = {
  title: {
    default: "Savanna Kitchen | Restaurant Management",
    template: "%s | Savanna Kitchen",
  },
  description:
    "Savanna Kitchen — Fresh Food, Great Taste. Restaurant operations powered by RestoOS.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <head>
        {/* Theme bootstrap: applies class on <html> before paint → no FOUC */}
        <Script id="theme-bootstrap" strategy="beforeInteractive">
          {THEME_BOOTSTRAP_SCRIPT}
        </Script>
      </head>
      <body className="min-h-screen flex flex-col font-sans antialiased">
        <I18nProvider>
          <Navbar />
          <DeliveryAlert />
          <AccessGuard>
            <main className="mx-auto w-full max-w-[1800px] flex-1 px-3 pb-8 pt-4 sm:px-6 lg:px-8">
              {children}
            </main>
            <footer
              className="mx-auto flex w-full max-w-[1800px] items-center justify-between gap-3 px-4 pb-5 text-xs sm:px-6 lg:px-8"
              style={{ color: "var(--theme-text-muted)" }}
            >
              <span className="font-semibold tracking-wide">SAVANNA KITCHEN</span>
              <span>Fresh Food, Great Taste · Powered by RestoOS</span>
            </footer>
          </AccessGuard>
        </I18nProvider>
      </body>
    </html>
  );
}