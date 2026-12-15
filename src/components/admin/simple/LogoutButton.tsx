"use client";

import { useState } from "react";

export default function LogoutButton() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/admin/logout", { method: "POST" }).catch(() => null);
        window.location.href = "/admin/login";
      }}
      className="flex min-h-[52px] w-full items-center justify-center rounded-[18px] border border-[#232323] bg-[#121212] text-base font-semibold text-[#ff9a9a] disabled:opacity-50"
    >
      Se déconnecter
    </button>
  );
}
