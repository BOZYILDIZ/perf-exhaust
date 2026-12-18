"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import type { AgendaSettingsData, WorkshopClosureData } from "@/lib/agenda/settings";
import { WEEKDAY_KEYS, type WeekdayKey } from "@/lib/agenda/types";
import { btn, input } from "./ui";

const LETTERS: Record<WeekdayKey, string> = { mon: "L", tue: "M", wed: "M", thu: "J", fri: "V", sat: "S", sun: "D" };
const NAMES: Record<WeekdayKey, string> = { mon: "lundi", tue: "mardi", wed: "mercredi", thu: "jeudi", fri: "vendredi", sat: "samedi", sun: "dimanche" };

function frDate(d: string) {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
}

/**
 * Horaires et congés en version simple : quels jours l'atelier est ouvert,
 * UNE seule plage horaire (matin + après-midi) appliquée à tous les jours
 * ouverts, et la liste des congés. L'agenda complet garde la possibilité
 * d'horaires différents par jour (Plus › Interface complète).
 */
export default function HoursEditor({ settings, closures, today }: { settings: AgendaSettingsData; closures: WorkshopClosureData[]; today: string }) {
  const router = useRouter();
  const firstOpen = WEEKDAY_KEYS.find((k) => settings.weeklyHours[k].enabled) ?? "mon";
  const ref = settings.weeklyHours[firstOpen];
  const differs = WEEKDAY_KEYS.some((k) => {
    const d = settings.weeklyHours[k];
    return d.enabled && (d.morningStart !== ref.morningStart || d.morningEnd !== ref.morningEnd || d.afternoonStart !== ref.afternoonStart || d.afternoonEnd !== ref.afternoonEnd);
  });

  const [open, setOpen] = useState<Record<WeekdayKey, boolean>>(Object.fromEntries(WEEKDAY_KEYS.map((k) => [k, settings.weeklyHours[k].enabled])) as Record<WeekdayKey, boolean>);
  const [hours, setHours] = useState({ morningStart: ref.morningStart || "08:00", morningEnd: ref.morningEnd || "12:00", afternoonStart: ref.afternoonStart, afternoonEnd: ref.afternoonEnd });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [adding, setAdding] = useState(false);
  const [range, setRange] = useState({ startDate: today, endDate: today, label: "" });
  const [closureMsg, setClosureMsg] = useState<string | null>(null);

  const saveHours = async () => {
    setSaving(true);
    setMsg(null);
    const weeklyHours = Object.fromEntries(WEEKDAY_KEYS.map((k) => [k, open[k]
      ? { enabled: true, ...hours }
      : { enabled: false, morningStart: "", morningEnd: "", afternoonStart: "", afternoonEnd: "" }]));
    try {
      const res = await fetch("/api/admin/agenda-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...settings, weeklyHours }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Erreur");
      setMsg({ ok: true, text: "Horaires enregistrés ✓" });
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setSaving(false);
    }
  };

  const addClosure = async () => {
    setClosureMsg(null);
    if (range.endDate < range.startDate) { setClosureMsg("La date de fin est avant la date de début."); return; }
    const check = await fetch(`/api/admin/agenda-closures/check?startDate=${range.startDate}&endDate=${range.endDate}`).then((r) => r.json()).catch(() => ({ appointments: [] }));
    const n = (check.appointments ?? []).length;
    if (n && !window.confirm(`${n} RDV ${n > 1 ? "sont" : "est"} déjà prévu${n > 1 ? "s" : ""} pendant ces congés. Ils ne seront pas annulés automatiquement : pense à les déplacer. Continuer ?`)) return;
    const res = await fetch("/api/admin/agenda-closures", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label: range.label.trim() || "Congés", startDate: range.startDate, endDate: range.endDate }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setClosureMsg(data.error || "Erreur"); return; }
    setAdding(false);
    setRange({ startDate: today, endDate: today, label: "" });
    router.refresh();
  };

  const removeClosure = async (c: WorkshopClosureData) => {
    if (!window.confirm(`Supprimer les congés « ${c.label} » ?`)) return;
    await fetch(`/api/admin/agenda-closures/${c.id}`, { method: "DELETE" });
    router.refresh();
  };

  const upcoming = closures.filter((c) => c.endDate >= today);
  const timeInput = `${input} h-12 min-w-0 px-2 text-center`;

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-3 rounded-[18px] border border-[#232323] bg-[#121212] p-4">
        <div className="text-[15px] font-bold">Jours d&apos;ouverture</div>
        <div className="grid grid-cols-7 gap-1.5">
          {WEEKDAY_KEYS.map((k) => (
            <button key={k} type="button" aria-pressed={open[k]} aria-label={`${NAMES[k]} ${open[k] ? "ouvert" : "fermé"}`} onClick={() => setOpen((o) => ({ ...o, [k]: !o[k] }))}
              className={`h-11 rounded-[10px] border text-sm font-bold ${open[k] ? "border-[#1266EA] bg-[#1266EA] text-white" : "border-[#2c2c2c] bg-[#141414] text-[#8a8a8a]"}`}>
              {LETTERS[k]}
            </button>
          ))}
        </div>
        <div className="mt-1 text-[15px] font-bold">Mes horaires</div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] min-[380px]:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm text-[#b5b5b5]">
          <span className="col-span-3 min-[380px]:col-span-1">Matin</span>
          <input type="time" aria-label="Début du matin" className={timeInput} value={hours.morningStart} onChange={(e) => setHours((h) => ({ ...h, morningStart: e.target.value }))} />
          <span>à</span>
          <input type="time" aria-label="Fin du matin" className={timeInput} value={hours.morningEnd} onChange={(e) => setHours((h) => ({ ...h, morningEnd: e.target.value }))} />
          <span className="col-span-3 mt-1 min-[380px]:col-span-1 min-[380px]:mt-0">Après-midi</span>
          <input type="time" aria-label="Début de l'après-midi" className={timeInput} value={hours.afternoonStart} onChange={(e) => setHours((h) => ({ ...h, afternoonStart: e.target.value }))} />
          <span>à</span>
          <input type="time" aria-label="Fin de l'après-midi" className={timeInput} value={hours.afternoonEnd} onChange={(e) => setHours((h) => ({ ...h, afternoonEnd: e.target.value }))} />
        </div>
        {differs ? <div className="text-xs text-[#ffc46b]">Tes jours avaient des horaires différents : en enregistrant, ces horaires s&apos;appliqueront à tous les jours ouverts.</div> : null}
        <button type="button" className={btn.blue} disabled={saving} onClick={saveHours}>{saving ? "Enregistrement…" : "Enregistrer les horaires"}</button>
        {msg ? <div className={`text-center text-sm ${msg.ok ? "text-[#7fe0a8]" : "text-[#ff9a9a]"}`}>{msg.text}</div> : null}
      </section>

      <section className="flex flex-col gap-2.5 rounded-[18px] border border-[#232323] bg-[#121212] p-4">
        <div className="text-[15px] font-bold">Congés et fermetures</div>
        {upcoming.length === 0 ? <div className="text-sm text-[#9a9a9a]">Aucun congé prévu.</div> : null}
        {upcoming.map((c) => (
          <div key={c.id} className="flex items-center gap-2.5 rounded-xl border border-[#262626] bg-[#0a0a0a] py-1.5 pl-3.5 pr-1.5">
            <span className="flex flex-1 flex-col">
              <span className="text-[15px] font-semibold">{c.startDate === c.endDate ? `Le ${frDate(c.startDate)}` : `Du ${frDate(c.startDate)} au ${frDate(c.endDate)}`}</span>
              <span className="text-xs text-[#9a9a9a]">{c.label}</span>
            </span>
            <button type="button" onClick={() => removeClosure(c)} aria-label={`Supprimer ${c.label}`} className="flex h-11 w-11 items-center justify-center text-[#ff9a9a]"><X size={18} aria-hidden /></button>
          </div>
        ))}
        {adding ? (
          <div className="flex flex-col gap-2 rounded-xl border border-[#2c2c2c] p-3">
            <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <label className="flex min-w-0 flex-col gap-1 text-[13px] text-[#b5b5b5]">Du<input type="date" className={`${input} h-12 min-w-0 px-2.5`} value={range.startDate} min={today} onChange={(e) => setRange((r) => ({ ...r, startDate: e.target.value, endDate: r.endDate < e.target.value ? e.target.value : r.endDate }))} /></label>
              <label className="flex min-w-0 flex-col gap-1 text-[13px] text-[#b5b5b5]">Au<input type="date" className={`${input} h-12 min-w-0 px-2.5`} value={range.endDate} min={range.startDate} onChange={(e) => setRange((r) => ({ ...r, endDate: e.target.value }))} /></label>
            </div>
            <label className="flex flex-col gap-1 text-[13px] text-[#b5b5b5]">Motif<input className={`${input} h-12`} placeholder="Facultatif — ex : Noël" value={range.label} onChange={(e) => setRange((r) => ({ ...r, label: e.target.value }))} /></label>
            {closureMsg ? <div className="text-sm text-[#ff9a9a]">{closureMsg}</div> : null}
            <div className="flex gap-2">
              <button type="button" className={btn.secondary} onClick={() => setAdding(false)}>Annuler</button>
              <button type="button" className={`${btn.blue} min-h-[46px] text-[15px]`} onClick={addClosure}>Enregistrer</button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="min-h-[48px] rounded-xl border border-dashed border-[#3a3a3a] bg-[#1a1a1a] text-[15px] font-semibold text-[#e6e6e6]">+ Ajouter des congés</button>
        )}
        <div className="text-xs text-[#9a9a9a]">Pendant les congés, aucun RDV ne peut être pris, ni par toi ni par le site.</div>
      </section>
    </div>
  );
}
