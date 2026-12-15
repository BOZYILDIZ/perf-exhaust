"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { homeWith } from "./Toast";
import { BottomBar, btn } from "./ui";

/** Actions d'une demande « À appeler » : fixer le RDV, ou la classer sans suite (et l'en ressortir si besoin). */
export default function LeadActions({ id, name, dropped }: { id: string; name: string; dropped: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setStatus = async (status: "REFUSE" | "A_CONTACTER", message: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/quote-requests/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      if (!res.ok) throw new Error();
      router.push(homeWith(message));
      router.refresh();
    } catch {
      setError("Erreur, réessaie.");
      setBusy(false);
    }
  };

  return (
    <BottomBar>
      {error ? <div className="text-center text-sm text-[#ff9a9a]">{error}</div> : null}
      {dropped ? (
        <button type="button" className={btn.primary} disabled={busy} onClick={() => setStatus("A_CONTACTER", `${name} est de retour dans « À appeler »`)}>
          Remettre dans « À appeler »
        </button>
      ) : (
        <>
          <Link href={`/admin/demande/${id}/rdv`} className={btn.primary}>Fixer le RDV</Link>
          <button
            type="button"
            className={btn.ghost}
            disabled={busy}
            onClick={() => { if (window.confirm(`Classer ${name} sans suite ? La demande ira dans l'historique.`)) void setStatus("REFUSE", `${name} classé sans suite`); }}
          >
            Pas intéressé — classer sans suite
          </button>
        </>
      )}
    </BottomBar>
  );
}
