import type { Metadata } from "next";
import AureliaNav from "@/components/hotel-template/AureliaNav";
import AureliaFooter from "@/components/hotel-template/AureliaFooter";
import PublicSiteFrame from "@/components/layout/PublicSiteFrame";
import "./globals.css";

export const metadata: Metadata = {
  title: "Keva Hotel | Uganda",
  description: "Explore accommodation and request a stay at Keva Hotel in Uganda.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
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
