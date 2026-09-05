"use client";

import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { parisDateString, parisTimeHHMM, parisWallTimeToUtc } from "@/lib/agenda/timezone";
import type { DurationOption } from "./ScheduleAppointmentModal";

export interface QuickAppointmentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  durationOptions: DurationOption[];
  defaultDurationMinutes: number;
  /** Préremplit date/heure si le formulaire est ouvert depuis un clic/tap sur un créneau de la grille — sinon repli sur "maintenant". */
  initialStartAt?: Date | null;
  onCreated: () => void;
}

const inputStyle = "w-full bg-transparent border border-gray-800 text-white text-sm px-3 py-3 min-h-[44px] focus:outline-none focus:border-brand-500 transition-colors placeholder-gray-700";
const labelStyle = "block text-xs font-bold tracking-widest uppercase text-gray-400 mb-2";

/**
 * Formulaire atelier RAPIDE (Agenda V2, 2026-09) — remplace l'ancien
 * formulaire en 3 sections (Client/Véhicule/RDV, 13 champs dont 6
 * obligatoires). Seul le véhicule est requis : "BMW 330d — ligne inox",
 * "Golf GTI — Paul — 06…" et même "RS3 — échappement" sont tous des RDV
 * valides. Jamais de fausse information créée pour remplir un champ vide —
 * voir POST /api/admin/appointments/manual.
 */
export default function QuickAppointmentModal({ open, onOpenChange, durationOptions, defaultDurationMinutes, initialStartAt, onCreated }: QuickAppointmentModalProps) {
  const [vehicle, setVehicle] = useState("");
  const [licensePlate, setLicensePlate] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [telephone, setTelephone] = useState("");
  const [email, setEmail] = useState("");
  const [prestation, setPrestation] = useState("");
  const [notes, setNotes] = useState("");
  const [dateStr, setDateStr] = useState("");
  const [timeStr, setTimeStr] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(defaultDurationMinutes);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    (async () => {
      const base = initialStartAt ?? new Date();
      setDateStr(parisDateString(base));
      setTimeStr(parisTimeHHMM(base));
      setDurationMinutes(defaultDurationMinutes);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialStartAt]);

  const canSubmit = Boolean(vehicle.trim() && dateStr && timeStr && durationMinutes > 0);

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const startAt = parisWallTimeToUtc(dateStr, timeStr);
      const res = await fetch("/api/admin/appointments/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicle: vehicle.trim(),
          licensePlate: licensePlate.trim() || undefined,
          customerName: customerName.trim() || undefined,
          telephone: telephone.trim() || undefined,
          email: email.trim() || undefined,
          prestation: prestation.trim() || undefined,
          notes: notes.trim() || undefined,
          startAt: startAt.toISOString(),
          durationMinutes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Impossible de créer ce rendez-vous.");
      onCreated();
      if (!data.emailSent && email.trim()) {
        setSuccessNotice("Rendez-vous créé — Confirmation email non envoyée (échec d'envoi), vérifiez l'adresse.");
      } else {
        onOpenChange(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur réseau — réessayez.");
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setVehicle(""); setLicensePlate(""); setCustomerName(""); setTelephone(""); setEmail("");
    setPrestation(""); setNotes(""); setError(null); setSuccessNotice(null);
  };

  return (
    <Dialog.Root open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/70 z-50" />
        <Dialog.Content className="fixed z-50 flex flex-col bg-[#0d0d0d] border-l border-[#1e1e1e] inset-0 sm:inset-y-0 sm:right-0 sm:left-auto sm:w-full sm:max-w-sm">
          <div className="flex items-center justify-between p-5 pb-4 flex-shrink-0 border-b border-[#1e1e1e]">
            <Dialog.Title className="text-white font-bold text-sm tracking-widest uppercase">Nouveau rendez-vous</Dialog.Title>
            <Dialog.Close className="text-gray-500 hover:text-white transition-colors p-1 -m-1" aria-label="Fermer">
              <X size={20} />
            </Dialog.Close>
          </div>

          <div className="p-5 overflow-y-auto flex-1 space-y-5">
            {successNotice ? (
              <div className="flex flex-col items-center text-center py-8 gap-4">
                <CheckCircle2 size={40} className="text-green-400" />
                <p className="text-white text-sm max-w-xs">{successNotice}</p>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  className="px-5 py-2.5 text-xs font-bold tracking-widest uppercase text-white"
                  style={{ background: "linear-gradient(135deg, #1266ea, #0d54c8)" }}
                >
                  Fermer
                </button>
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="qa-vehicle" className={labelStyle}>Véhicule *</label>
                  <input id="qa-vehicle" value={vehicle} onChange={(e) => setVehicle(e.target.value)} className={inputStyle} placeholder="BMW 330d, RS3, Golf GTI..." autoFocus />
                </div>
                <div>
                  <label htmlFor="qa-plate" className={labelStyle}>Immatriculation <span className="text-gray-600 normal-case">(facultatif)</span></label>
                  <input id="qa-plate" value={licensePlate} onChange={(e) => setLicensePlate(e.target.value)} className={inputStyle} placeholder="AA-123-AA" />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="qa-name" className={labelStyle}>Client <span className="text-gray-600 normal-case">(facultatif)</span></label>
                    <input id="qa-name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className={inputStyle} placeholder="Paul, ou nom complet" />
                  </div>
                  <div>
                    <label htmlFor="qa-tel" className={labelStyle}>Téléphone <span className="text-gray-600 normal-case">(facultatif)</span></label>
                    <input id="qa-tel" type="tel" value={telephone} onChange={(e) => setTelephone(e.target.value)} className={inputStyle} placeholder="06 XX XX XX XX" />
                  </div>
                </div>
                <div>
                  <label htmlFor="qa-email" className={labelStyle}>Email <span className="text-gray-600 normal-case">(facultatif)</span></label>
                  <input id="qa-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputStyle} placeholder="Optionnel" />
                </div>

                <div>
                  <label htmlFor="qa-prestation" className={labelStyle}>Motif / prestation</label>
                  <input id="qa-prestation" value={prestation} onChange={(e) => setPrestation(e.target.value)} className={inputStyle} placeholder="Ligne inox, révision..." />
                </div>
                <div>
                  <label htmlFor="qa-notes" className={labelStyle}>Notes internes</label>
                  <textarea id="qa-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={`${inputStyle} resize-y`} />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="qa-date" className={labelStyle}>Date</label>
                    <input id="qa-date" type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} className={inputStyle} />
                  </div>
                  <div>
                    <label htmlFor="qa-time" className={labelStyle}>Heure</label>
                    <input id="qa-time" type="time" value={timeStr} onChange={(e) => setTimeStr(e.target.value)} className={inputStyle} />
                  </div>
                </div>
                <div>
                  <label htmlFor="qa-duration" className={labelStyle}>Durée</label>
                  <select id="qa-duration" value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} className={`${inputStyle} appearance-none`}>
                    {durationOptions.map((d) => (
                      <option key={d.minutes} value={d.minutes} style={{ background: "#0d0d0d" }}>{d.label}</option>
                    ))}
                  </select>
                </div>

                {error && (
                  <p className="text-sm text-red-400 px-4 py-2.5 border border-red-500/25 bg-red-500/5 flex items-start gap-2">
                    <AlertCircle size={15} className="flex-shrink-0 mt-0.5" /> {error}
                  </p>
                )}
              </>
            )}
          </div>

          {!successNotice && (
            <div className="p-5 pt-4 flex-shrink-0 border-t border-[#1e1e1e] flex flex-col sm:flex-row sm:justify-end gap-3" style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}>
              <Dialog.Close asChild>
                <button type="button" className="w-full sm:w-auto px-5 py-3 min-h-[44px] text-xs font-bold tracking-widest uppercase text-gray-400 hover:text-white transition-colors">
                  Annuler
                </button>
              </Dialog.Close>
              <button
                type="button"
                onClick={submit}
                disabled={!canSubmit || submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] text-xs font-bold tracking-widest uppercase text-white disabled:opacity-50 transition-transform active:scale-95"
                style={{ background: "linear-gradient(135deg, #1266ea, #0d54c8)" }}
              >
                {submitting ? <Loader2 size={14} className="animate-spin" /> : null}
                Créer le rendez-vous
              </button>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
