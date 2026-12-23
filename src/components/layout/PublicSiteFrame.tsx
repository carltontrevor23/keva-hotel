"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type PublicSiteFrameProps = {
  children: ReactNode;
  navigation: ReactNode;
  footer: ReactNode;
};

export default function PublicSiteFrame({
  children,
  navigation,
  footer,
}: PublicSiteFrameProps) {
  const pathname = usePathname();
  const isDashboardRoute =
    pathname === "/admin" ||
    pathname?.startsWith("/admin/") ||
    pathname === "/staff" ||
    pathname?.startsWith("/staff/");

  if (isDashboardRoute) {
    return children;
  }

  return (
    <>
      {navigation}
      <main>{children}</main>
      {footer}
    </>
  );
}
