import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/navbar";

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
    <html lang="en" className="dark">
      {/* Page color + the aurora glow come from globals.css (palette block). */}
      <body className="min-h-screen flex flex-col font-sans text-foreground antialiased">
        <Navbar />
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
