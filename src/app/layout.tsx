import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import AureliaNav from "@/components/hotel-template/AureliaNav";
import AureliaFooter from "@/components/hotel-template/AureliaFooter";
import PublicSiteFrame from "@/components/layout/PublicSiteFrame";
import "./globals.css";

const serif = Fraunces({ subsets: ["latin"], variable: "--font-aurelia-serif", display: "swap" });
const sans = Inter({ subsets: ["latin"], variable: "--font-aurelia-sans", display: "swap" });

export const metadata: Metadata = {
  title: "Aurelia — Cliffside Boutique Hotel",
  description: "A cliffside Mediterranean boutique hotel.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body
        className="min-h-screen bg-[#FBF9F4] text-[#1A1A1A] antialiased"
        style={{ fontFamily: "var(--font-aurelia-sans), system-ui, sans-serif" }}
      >
        <PublicSiteFrame
          navigation={<AureliaNav />}
          footer={<AureliaFooter />}
        >
          {children}
        </PublicSiteFrame>
      </body>
    </html>
  );
}
