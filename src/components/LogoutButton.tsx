"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export function LogoutButton({ showLabel = false }: { showLabel?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const logout = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Even if the request fails, navigating away keeps the UI honest about the attempted sign-out.
    } finally {
      router.replace("/login");
      router.refresh();
    }
  };

  return (
    <button
      type="button"
      className={`oj-btn oj-btn-${showLabel ? "secondary oj-btn-block" : "ghost oj-btn-icon"}`}
      onClick={() => void logout()}
      disabled={busy}
      aria-label="Sign Out"
      title="Sign Out"
    >
      {busy ? <span className="oj-spinner" aria-hidden="true" /> : <LogOut size={17} aria-hidden="true" />}
      {showLabel ? <span>{busy ? "Signing Out..." : "Sign Out"}</span> : null}
    </button>
  );
}
