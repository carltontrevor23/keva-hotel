"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");

    try {
      const result = await authClient.signIn.email({ email, password });

      if (result.error || !result.data) {
        setError("Unable to sign in with those details. Please try again.");
        return;
      }

      router.replace(
        result.data.user.role === "ADMIN" ? "/admin" : "/staff"
      );
      router.refresh();
    } catch {
      setError("Sign-in is temporarily unavailable. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-10 space-y-6">
      <div>
        <label
          htmlFor="email"
          className="mb-2 block text-xs uppercase tracking-[0.16em] text-[#1A1A1A]"
        >
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          maxLength={254}
          required
          className="w-full border border-[#E7E1D6] bg-white px-4 py-3 text-base transition focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E572E] sm:text-sm"
        />
      </div>

      <div>
        <label
          htmlFor="password"
          className="mb-2 block text-xs uppercase tracking-[0.16em] text-[#1A1A1A]"
        >
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          maxLength={128}
          required
          className="w-full border border-[#E7E1D6] bg-white px-4 py-3 text-base transition focus:border-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E572E] sm:text-sm"
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full bg-[#1A1A1A] px-6 py-4 text-xs uppercase tracking-[0.18em] text-[#FBF9F4] transition hover:bg-[#34312B] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
