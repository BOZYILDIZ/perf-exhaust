"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import SlotChooser, { type DurationOption, type SlotSelection } from "./SlotChooser";
import { homeWith } from "./Toast";
import { BottomBar, btn } from "./ui";

/**
 * Écran « Fixer le RDV » (depuis une demande) et « Déplacer le RDV » —
 * réutilise les routes existantes (création liée à la demande /
 * déplacement), qui envoient elles-mêmes les mails au client.
 */
export default function BookingForm({
  mode,
  quoteRequestId,
  appointmentId,
  customerName,
  hasEmail,
  durations,
  initialDuration,
}: {
  mode: "lead" | "move";
  quoteRequestId?: string;
  appointmentId?: string;
  customerName: string;
  hasEmail: boolean;
  durations: DurationOption[];
  initialDuration: number;
}) {
  const router = useRouter();
  const [sel, setSel] = useState<SlotSelection | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const onChange = useCallback((s: SlotSelection | null) => setSel(s), []);

  const submit = async () => {
    if (!sel) return;
    setBusy(true);
    setError(null);
    const url = mode === "lead" ? "/api/admin/appointments" : `/api/admin/appointments/${appointmentId}/reschedule`;
    const body = mode === "lead"
      ? { quoteRequestId, startAt: sel.startAt, durationMinutes: sel.durationMinutes }
      : { startAt: sel.startAt, durationMinutes: sel.durationMinutes };
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(res.status === 409 ? "Ce créneau vient d'être pris — choisis un autre horaire." : data.error || "Erreur, réessaie.");
        setReloadKey((k) => k + 1);
        return;
      }
      const mail = hasEmail ? " — mail envoyé au client" : "";
      router.push(homeWith(mode === "lead" ? `RDV fixé ${sel.summary}${mail}` : `RDV déplacé au ${sel.summary}${mail}`));
      router.refresh();
    } catch {
      setError("Pas de connexion — réessaie dans un instant.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SlotChooser durations={durations} initialDuration={initialDuration} excludeAppointmentId={appointmentId} reloadKey={reloadKey} onChange={onChange} />
      <BottomBar>
        {error ? <div className="text-center text-sm text-[#ffc46b]">{error}</div> : null}
        <button type="button" className={btn.blue} disabled={!sel || busy} onClick={submit}>
          {busy ? "Enregistrement…" : sel ? `${mode === "lead" ? "Confirmer" : "Déplacer"} · ${sel.summary}` : "Choisis un horaire"}
        </button>
        <div className="text-center text-xs text-[#9a9a9a]">
          {hasEmail ? "Mail de confirmation + rappel la veille envoyés automatiquement" : `${customerName} n'a pas d'email : aucun mail ne sera envoyé`}
        </div>
      </BottomBar>
    </>
  );
}
