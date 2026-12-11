import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/navbar";
import AccessGuard from "@/components/access-guard";
import { DeliveryAlert } from "@/components/delivery-alert";
import { I18nProvider } from "@/lib/i18n/use-i18n";


export const metadata: Metadata = {
  title: "RestoOS - Restaurant Management System",
  description:
    "All-in-one restaurant management system with POS, Kitchen Display, Inventory, and Analytics",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
  <html lang="en" dir="ltr" className="dark" suppressHydrationWarning>
    <body className="min-h-screen flex flex-col font-sans text-foreground antialiased">
      <I18nProvider>  {/* ← Must be at the top */}
        <Navbar />
        <DeliveryAlert />
        <AccessGuard>
          <main>{children}</main>
        </AccessGuard>
      </I18nProvider>
    </body>
  </html>
  );
}
