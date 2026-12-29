import type { Metadata } from "next";
import localFont from "next/font/local";
import AureliaNav from "@/components/hotel-template/AureliaNav";
import AureliaFooter from "@/components/hotel-template/AureliaFooter";
import PublicSiteFrame from "@/components/layout/PublicSiteFrame";
import "./globals.css";

const cormorantGaramond = localFont({
  src: "../fonts/CormorantGaramond-Variable.ttf",
  variable: "--font-cormorant-garamond",
  display: "swap",
  weight: "300 700",
});

const inter = localFont({
  src: "../fonts/Inter-Variable.ttf",
  variable: "--font-inter",
  display: "swap",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "Keva Hotel | Uganda",
  description: "Explore accommodation and request a stay at Keva Hotel in Uganda.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        className={`${cormorantGaramond.variable} ${inter.variable} min-h-screen bg-[#FBF9F4] text-[#1A1A1A] antialiased`}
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
