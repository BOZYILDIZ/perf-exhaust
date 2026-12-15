"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

const CURRENT = process.env.APP_VERSION ?? "dev";
const CHECK_EVERY_MS = 5 * 60 * 1000;

/** Vrai si le serveur sert une version différente de celle chargée dans l'appli. */
export async function isNewVersionAvailable(): Promise<boolean> {
  try {
    const res = await fetch("/api/admin/version", { cache: "no-store" });
    if (!res.ok) return false;
    const { version } = (await res.json()) as { version?: string };
    return Boolean(version) && version !== CURRENT;
  } catch {
    return false;
  }
}

/** Recharge l'appli en passant par le réseau (le service worker ne garde jamais les pages, voir public/admin/sw.js). */
export function reloadToLatest() {
  const url = new URL(window.location.href);
  url.searchParams.set("v", String(Date.now()));
  window.location.replace(url.toString());
}

/**
 * Bandeau « Nouvelle version disponible » — sur iPhone, une appli installée
 * reste souvent ouverte en arrière-plan pendant des jours avec l'ancienne
 * version. On vérifie au retour sur l'appli (visibilitychange) et toutes les
 * 5 min ; un tap recharge la nouvelle version.
 */
export default function UpdateBanner() {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    let alive = true;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      if (await isNewVersionAvailable()) {
        if (alive) setAvailable(true);
      }
    };
    void check();
    const timer = window.setInterval(check, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  if (!available) return null;
  return (
    <button
      type="button"
      onClick={reloadToLatest}
      className="fixed inset-x-3 z-50 flex items-center gap-3 rounded-2xl px-4 py-3 text-left text-white shadow-2xl"
      style={{ top: "calc(env(safe-area-inset-top) + 10px)", background: "#1266EA" }}
    >
      <RefreshCw size={20} className="flex-shrink-0" aria-hidden />
      <span className="flex-1">
        <span className="block text-[15px] font-bold">Nouvelle version disponible</span>
        <span className="block text-[13px] opacity-90">Touche ici pour mettre à jour</span>
      </span>
      <span className="rounded-full bg-white px-3 py-1.5 text-[13px] font-bold" style={{ color: "#1266EA" }}>Mettre à jour</span>
    </button>
  );
}
