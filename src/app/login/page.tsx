import type { Metadata } from "next";
import Image from "next/image";
import LoginForm from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Staff sign in | Keva Hotel",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <section className="min-h-[70vh] bg-[#FBF9F4] px-6 pb-24 pt-36 md:px-10">
      <div className="mx-auto max-w-md border border-[#E7E1D6] bg-[#F2ECE1] p-8 md:p-12">
        <Image src="/images/keva-logo.jpeg" alt="Keva Hotel" width={128} height={128} className="h-24 w-24 object-contain" />
        <h1
          className="mt-4 text-4xl text-[#1A1A1A]"
          style={{ fontFamily: "var(--font-aurelia-serif)" }}
        >
          Welcome back
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#4E4A43]">
          Sign in to your staff account.
        </p>
        <LoginForm />
        <p className="mt-6 text-xs leading-5 text-[#4E4A43]">
          Staff accounts are provided by the hotel administrator. Public
          registration is not available.
        </p>
      </div>
    </section>
  );
}
