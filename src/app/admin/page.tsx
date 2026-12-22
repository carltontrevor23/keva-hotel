import { notFound, redirect } from "next/navigation";
import LogoutButton from "@/components/auth/LogoutButton";
import {
  AuthenticationRequiredError,
  AuthorizationDeniedError,
  requireAdmin,
} from "@/lib/authz";

export const metadata = {
  title: "Administrator | Keva Hotel",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  let user;

  try {
    user = await requireAdmin();
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) {
      redirect("/login");
    }
    if (error instanceof AuthorizationDeniedError) {
      notFound();
    }
    throw error;
  }

  return (
    <section className="min-h-[70vh] bg-[#FBF9F4] px-6 pb-24 pt-36 md:px-10">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs uppercase tracking-[0.2em] text-[#6E572E]">
          Administrator
        </p>
        <h1
          className="mt-4 text-4xl text-[#1A1A1A]"
          style={{ fontFamily: "var(--font-aurelia-serif)" }}
        >
          Authentication foundation
        </h1>
        <p className="mt-4 text-sm leading-6 text-[#4E4A43]">
          Signed in as {user.name}. The administrator dashboard has not been
          built yet.
        </p>
        <div className="mt-8">
          <LogoutButton />
        </div>
      </div>
    </section>
  );
}
