"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, ExternalLink } from "lucide-react";
import { homeWith } from "./Toast";
import { BottomBar, btn } from "./ui";

export interface PennylaneInfo {
  name: string;
  phone: string;
  email: string;
  address: string;
  vehicle: string;
  work: string;
}

function pennylaneText(p: PennylaneInfo): string {
  return [
    `Client : ${p.name}`,
    p.phone && `Téléphone : ${p.phone}`,
    p.email && `Email : ${p.email}`,
    p.address && `Adresse : ${p.address}`,
    `Véhicule : ${p.vehicle}`,
    p.work && `Travaux : ${p.work}`,
  ].filter(Boolean).join("\n");
}

/**
 * Boutons d'un RDV selon où il en est : à faire (terminé / déplacer /
 * annuler), terminé (facture : copier pour Pennylane / facture faite).
 */
export default function AppointmentActions({
  id, name, hasEmail, stage, pennylane, realisationId, inPennylane,
}: {
  id: string;
  name: string;
  hasEmail: boolean;
  stage: "todo" | "invoice";
  pennylane: PennylaneInfo;
  realisationId: string | null;
  inPennylane: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const post = async (url: string, body?: unknown) => {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Erreur, réessaie.");
    return data;
  };

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    setError(null);
    try {
      const message = await fn();
      router.push(homeWith(message));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur, réessaie.");
      setBusy(false);
    }
  };

  const finish = () => run(async () => {
    const r = await post(`/api/admin/simple/appointments/${id}/finish`);
    if (r.notified || r.alreadyNotified) return `Mail « véhicule prêt » envoyé à ${name}`;
    if (!hasEmail) return `${name} terminé — pas d'email, préviens-le par téléphone`;
    return `${name} terminé — le mail n'est pas parti, préviens-le par téléphone`;
  });

  const cancel = () => {
    if (!window.confirm(`Annuler le RDV de ${name} ?${hasEmail ? " Le client sera prévenu par mail." : ""}`)) return;
    void run(async () => {
      await post(`/api/admin/appointments/${id}/cancel`);
      return `RDV de ${name} annulé${hasEmail ? " — le client est prévenu par mail" : ""}`;
    });
  };

  const invoiceDone = () => run(async () => {
    await post(`/api/admin/simple/appointments/${id}/invoice-done`);
    return `Dossier ${name} clôturé${hasEmail ? " — la demande d'avis Google partira toute seule" : ""}`;
  });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(pennylaneText(pennylane));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Copie impossible sur cet appareil.");
    }
  };

  const createRealisation = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await post(`/api/admin/appointments/${id}/create-realisation`);
      router.push(`/admin/realisations/${r.id}/edit`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur, réessaie.");
      setBusy(false);
    }
  };

  return (
    <BottomBar>
      {error ? <div className="text-center text-sm text-[#ff9a9a]">{error}</div> : null}
      {stage === "todo" ? (
        <>
          <button type="button" className={btn.green} disabled={busy} onClick={finish}>Véhicule terminé</button>
          <div className="text-center text-xs text-[#9a9a9a]">{hasEmail ? "Le client reçoit « Votre véhicule est prêt » par mail" : "Pas d'email : pense à le prévenir par téléphone"}</div>
          <div className="flex gap-2">
            <Link href={`/admin/rdv/${id}/deplacer`} className={btn.secondary}>Déplacer</Link>
            <button type="button" className={btn.danger} disabled={busy} onClick={cancel}>Annuler le RDV</button>
          </div>
        </>
      ) : (
        <>
          {inPennylane ? (
            <div className="flex items-center gap-2 rounded-xl border border-[#1d4d33] bg-[#0f2a1c] px-3.5 py-2.5 text-[14px] text-[#9ff0c0]">
              <Check size={18} aria-hidden className="flex-shrink-0" /> Client déjà dans Pennylane — fais la facture sur sa fiche
            </div>
          ) : (
            <div className="rounded-xl border border-[#4d3a1d] bg-[#2a200f] px-3.5 py-2.5 text-[14px] text-[#ffd08a]">
              Client ajouté à la main, pas encore dans Pennylane : copie ses infos pour le créer.
            </div>
          )}
          <a href="https://app.pennylane.com/" target="_blank" rel="noopener noreferrer" className={btn.primary}>
            <ExternalLink size={20} aria-hidden /> Ouvrir Pennylane
          </a>
          {!inPennylane ? (
            <button type="button" className={btn.secondary} disabled={busy} onClick={copy}>
              {copied ? <><Check size={20} aria-hidden /> Copié — colle dans Pennylane</> : <><Copy size={20} aria-hidden /> Copier ses infos</>}
            </button>
          ) : null}
          <button type="button" className={btn.secondary} disabled={busy} onClick={invoiceDone}>Facture faite</button>
          {realisationId ? (
            <Link href={`/admin/realisations/${realisationId}/edit`} className={btn.ghost}>Voir la réalisation pour le site</Link>
          ) : (
            <button type="button" className={btn.ghost} disabled={busy} onClick={createRealisation}>Mettre ce travail sur le site (réalisation)</button>
          )}
        </>
      )}
    </BottomBar>
  );
}
