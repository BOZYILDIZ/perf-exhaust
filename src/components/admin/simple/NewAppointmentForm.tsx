"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Car, User } from "lucide-react";
import SlotChooser, { type DurationOption, type SlotSelection } from "./SlotChooser";
import { homeWith } from "./Toast";
import { BottomBar, btn, input } from "./ui";

const BRANDS = ["Volkswagen", "BMW", "Audi", "Mercedes", "Renault", "Peugeot", "Seat", "Porsche"];

function Block({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-[18px] border border-[#232323] bg-[#121212] p-4">
      <div className="flex items-center gap-2.5">
        <span className="flex h-[30px] w-[30px] items-center justify-center rounded-[9px] bg-[#0f2a57] text-[#a9c9ff]">{icon}</span>
        <span className="text-[15px] font-bold">{title}</span>
      </div>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="flex min-w-0 flex-col gap-1.5 text-[13px] text-[#b5b5b5]">{label}{children}</label>;
}

/**
 * « + Nouveau RDV » — le strict minimum est un nom (ou prénom), la marque et
 * le modèle : tout le reste est facultatif. Le bouton reste gris et dit
 * exactement ce qui manque, sans astérisque ni message d'erreur.
 */
export default function NewAppointmentForm({ durations }: { durations: DurationOption[] }) {
  const router = useRouter();
  const [f, setF] = useState({ name: "", phone: "", email: "", marque: "", modele: "", notes: "" });
  const [sel, setSel] = useState<SlotSelection | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const onChange = useCallback((s: SlotSelection | null) => setSel(s), []);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((v) => ({ ...v, [k]: e.target.value }));

  const missing = [
    !f.name.trim() && "un nom",
    !f.marque.trim() && "la marque",
    !f.modele.trim() && "le modèle",
    !sel && "un horaire",
  ].filter(Boolean) as string[];
  const ok = missing.length === 0;

  const submit = async () => {
    if (!ok || !sel) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/simple/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, startAt: sel.startAt, durationMinutes: sel.durationMinutes }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Erreur, réessaie.");
        if (res.status === 409) setReloadKey((k) => k + 1);
        setBusy(false);
        return;
      }
      router.push(homeWith(`RDV ajouté — ${f.name.trim()}, ${sel.summary}${data.emailSent ? " — mail envoyé" : ""}`));
      router.refresh();
    } catch {
      setError("Pas de connexion — réessaie dans un instant.");
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Block icon={<User size={16} aria-hidden />} title="Client">
        <Field label="Nom ou prénom"><input className={`${input} h-[50px] text-[17px]`} value={f.name} onChange={set("name")} placeholder="Ex : Karim" autoComplete="off" /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Téléphone"><input className={`${input} h-12`} type="tel" inputMode="tel" value={f.phone} onChange={set("phone")} placeholder="Facultatif" /></Field>
          <Field label="Email"><input className={`${input} h-12`} type="email" inputMode="email" autoCapitalize="none" value={f.email} onChange={set("email")} placeholder="Facultatif" /></Field>
        </div>
      </Block>

      <Block icon={<Car size={16} aria-hidden />} title="Voiture">
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]">
          {BRANDS.map((b) => (
            <button key={b} type="button" onClick={() => setF((v) => ({ ...v, marque: b }))} aria-pressed={f.marque === b}
              className={`h-[38px] flex-shrink-0 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-semibold ${f.marque === b ? "border-[#1266EA] bg-[#1266EA] text-white" : "border-[#2c2c2c] bg-[#141414] text-[#e6e6e6]"}`}>
              {b}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Marque"><input className={`${input} h-[50px]`} value={f.marque} onChange={set("marque")} placeholder="Ex : BMW" /></Field>
          <Field label="Modèle"><input className={`${input} h-[50px]`} value={f.modele} onChange={set("modele")} placeholder="Ex : M240i" /></Field>
        </div>
        <Field label="Travaux prévus">
          <textarea rows={2} className={`${input} resize-none py-3 text-[15px]`} value={f.notes} onChange={set("notes")} placeholder="Facultatif — ex : valve + sorties noires" />
        </Field>
      </Block>

      <Block icon={<CalendarDays size={16} aria-hidden />} title="Quand">
        <SlotChooser durations={durations} initialDuration={60} reloadKey={reloadKey} onChange={onChange} />
      </Block>

      <BottomBar>
        {error ? <div className="text-center text-sm text-[#ff9a9a]">{error}</div> : null}
        <button type="button" className={btn.blue} disabled={!ok || busy} onClick={submit}>
          {busy ? "Enregistrement…" : `Ajouter${sel ? ` · ${sel.summary}` : ""}`}
        </button>
        <div className={`text-center text-xs ${ok ? "text-[#9a9a9a]" : "text-[#ffc46b]"}`}>
          {!ok ? `Il manque juste ${missing.join(", ")}` : f.email.trim() ? "Mail de confirmation + rappel la veille envoyés au client" : "Pas d'email : aucun mail ne sera envoyé, c'est normal"}
        </div>
      </BottomBar>
    </div>
  );
}
