"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Message de confirmation après une action (« RDV fixé… », « Mail envoyé… »)
 * — transmis par l'URL (?ok=…) lors du retour à l'accueil, affiché 3,5 s
 * puis retiré de l'URL pour ne pas réapparaître au rechargement.
 */
export default function Toast() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const message = params.get("ok");
  const [hidden, setHidden] = useState<string | null>(null);

  useEffect(() => {
    if (!message) return;
    const t = window.setTimeout(() => {
      setHidden(message);
      router.replace(pathname, { scroll: false });
    }, 3500);
    return () => window.clearTimeout(t);
  }, [message, pathname, router]);

  if (!message || hidden === message) return null;
  return (
    <div role="status" className="fixed inset-x-[18px] z-40 mx-auto max-w-md rounded-xl bg-[#f2f2f2] px-4 py-3.5 text-sm font-semibold text-[#0a0a0a] shadow-2xl" style={{ bottom: "calc(env(safe-area-inset-bottom) + 24px)" }}>
      {message}
    </div>
  );
}

/** URL de l'accueil avec un message de confirmation. */
export function homeWith(message: string): string {
  return `/admin?ok=${encodeURIComponent(message)}`;
}
