"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function LogoutButton() {
  const router = useRouter();
  const [error, setError] = useState("");

  async function handleLogout() {
    setError("");

    try {
      const result = await authClient.signOut();

      if (result.error) {
        setError("Sign-out failed. Please try again.");
        return;
      }

      router.replace("/login");
      router.refresh();
    } catch {
      setError("Sign-out is temporarily unavailable. Please try again.");
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleLogout}
        className="border border-[#1A1A1A] px-5 py-3 text-xs uppercase tracking-[0.16em] transition hover:bg-[#1A1A1A] hover:text-[#FBF9F4]"
      >
        Sign out
      </button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
