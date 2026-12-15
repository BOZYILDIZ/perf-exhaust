"use client";

import Link from "next/link";
import { useState } from "react";

export interface PublishItem {
  id: string;
  title: string;
  sub?: string;
  image?: string | null;
  published: boolean;
  editHref: string;
}

/**
 * Liste avec un interrupteur « en ligne / masqué » par élément (réalisations,
 * prestations, FAQ). Modifier le contenu ouvre le formulaire complet existant.
 */
export default function PublishList({ kind, items, withImage = false }: { kind: "project" | "service" | "faq"; items: PublishItem[]; withImage?: boolean }) {
  const [state, setState] = useState<Record<string, boolean>>(Object.fromEntries(items.map((i) => [i.id, i.published])));
  const [error, setError] = useState<string | null>(null);

  const toggle = async (id: string) => {
    const next = !state[id];
    setState((s) => ({ ...s, [id]: next }));
    setError(null);
    const res = await fetch("/api/admin/simple/publish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, id, published: next }) }).catch(() => null);
    if (!res?.ok) {
      setState((s) => ({ ...s, [id]: !next }));
      setError("Pas enregistré — réessaie.");
    }
  };

  return (
    <div className="flex flex-col gap-2.5">
      {error ? <div className="text-center text-sm text-[#ff9a9a]">{error}</div> : null}
      {items.map((i) => {
        const on = state[i.id];
        return (
          <div key={i.id} className="flex items-center gap-3 rounded-2xl border border-[#242424] bg-[#141414] p-2.5">
            {withImage ? (
              <span className="flex h-[64px] w-[64px] flex-shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#1c1c1c] text-[11px] text-[#8a8a8a]">
                {/* eslint-disable-next-line @next/next/no-img-element -- vignette d'admin, images Blob déjà optimisées */}
                {i.image ? <img src={i.image} alt="" className="h-full w-full object-cover" loading="lazy" /> : "Pas de photo"}
              </span>
            ) : null}
            <Link href={i.editHref} className="flex min-w-0 flex-1 flex-col gap-0.5 py-1 pl-1">
              <span className="line-clamp-2 text-[15px] font-semibold">{i.title}</span>
              <span className="text-xs text-[#9a9a9a]">{on ? "Visible sur le site" : "Masqué"}{i.sub ? ` · ${i.sub}` : ""} · Modifier ›</span>
            </Link>
            <button type="button" role="switch" aria-checked={on} aria-label={`${on ? "Masquer" : "Afficher"} ${i.title}`} onClick={() => toggle(i.id)}
              className={`relative h-8 w-[52px] flex-shrink-0 rounded-full transition-colors ${on ? "bg-[#1266EA]" : "bg-[#333]"}`}>
              <span className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${on ? "left-6" : "left-1"}`} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
