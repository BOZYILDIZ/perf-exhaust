"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { dayShort, dayNumber, dayLong, hourLabel } from "@/lib/simple/format";
import { Label } from "./ui";

export interface DurationOption {
  label: string;
  minutes: number;
}

export interface SlotSelection {
  startAt: string;
  durationMinutes: number;
  summary: string;
}

interface GridSlot { startAt: string; endAt: string; free: boolean }
interface GridDay { date: string; closed: boolean; slots: GridSlot[] }

const chip = (selected: boolean, disabled: boolean) =>
  disabled
    ? "border-[#2c2c2c] bg-[#0d0d0d] text-[#5a5a5a] line-through"
    : selected
      ? "border-[#1266EA] bg-[#1266EA] text-white"
      : "border-[#2c2c2c] bg-[#141414] text-[#e6e6e6]";

/**
 * Choix jour / heure / durée de l'admin simplifié. Les heures déjà prises
 * (RDV existants, temps tampon) et les jours fermés (week-end, congés) sont
 * affichés barrés et ne sont jamais cliquables — la vérification finale
 * reste faite côté serveur au moment d'enregistrer (deux réservations au
 * même moment → la seconde est refusée).
 */
export default function SlotChooser({
  durations,
  initialDuration,
  excludeAppointmentId,
  reloadKey = 0,
  onChange,
}: {
  durations: DurationOption[];
  initialDuration: number;
  excludeAppointmentId?: string;
  reloadKey?: number;
  onChange: (sel: SlotSelection | null) => void;
}) {
  const [duration, setDuration] = useState(initialDuration);
  const [days, setDays] = useState<GridDay[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const qs = new URLSearchParams({ durationMinutes: String(duration), days: "21" });
    if (excludeAppointmentId) qs.set("excludeAppointmentId", excludeAppointmentId);
    fetch(`/api/admin/simple/slots?${qs}`, { cache: "no-store" })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Impossible de charger les horaires");
        return data.days as GridDay[];
      })
      .then((grid) => {
        if (!alive) return;
        setError(null);
        setDays(grid);
        // Garde le jour choisi s'il a encore de la place, sinon le premier jour libre.
        setDate((current) => {
          const keep = grid.find((d) => d.date === current && d.slots.some((s) => s.free));
          return keep ? keep.date : grid.find((d) => d.slots.some((s) => s.free))?.date ?? null;
        });
      })
      .catch((e: Error) => alive && setError(e.message));
    return () => { alive = false; };
  }, [duration, excludeAppointmentId, reloadKey]);

  const day = useMemo(() => days?.find((d) => d.date === date) ?? null, [days, date]);

  // Heure : la sélection si elle est encore libre ce jour-là, sinon la première heure libre du jour.
  const startAt = useMemo(() => {
    if (!day) return null;
    return day.slots.some((s) => s.startAt === picked && s.free) ? picked : day.slots.find((s) => s.free)?.startAt ?? null;
  }, [day, picked]);

  useEffect(() => {
    if (!startAt) { onChange(null); return; }
    const d = durations.find((x) => x.minutes === duration);
    onChange({ startAt, durationMinutes: duration, summary: `${dayShort(startAt)} ${dayNumber(startAt)} à ${hourLabel(startAt)}${d ? ` · ${d.label}` : ""}` });
  }, [startAt, duration, durations, onChange]);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Label>Durée</Label>
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${durations.length}, minmax(0, 1fr))` }}>
          {durations.map((d) => (
            <button key={d.minutes} type="button" onClick={() => setDuration(d.minutes)} aria-pressed={d.minutes === duration}
              className={`min-h-[48px] rounded-xl border px-1 text-[15px] font-semibold ${chip(d.minutes === duration, false)}`}>
              {d.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <Label>Jour</Label>
        {error ? <div className="rounded-xl border border-[#3a1414] bg-[#1a0d0d] p-3 text-sm text-[#ff9a9a]">{error}</div> : null}
        {!days && !error ? <div className="flex h-[66px] items-center gap-2 text-sm text-[#9a9a9a]"><Loader2 size={16} className="animate-spin" /> Chargement des horaires…</div> : null}
        {days ? (
          <div className="-mx-[18px] flex gap-1.5 overflow-x-auto px-[18px] pb-1 [scrollbar-width:none]">
            {days.map((d) => {
              const full = !d.closed && !d.slots.some((s) => s.free);
              const off = d.closed || full;
              return (
                <button key={d.date} type="button" disabled={off} onClick={() => setDate(d.date)} aria-pressed={d.date === date}
                  aria-label={`${dayLong(`${d.date}T12:00:00Z`)}${d.closed ? ", fermé" : full ? ", complet" : ""}`}
                  className={`flex min-h-[66px] w-[60px] flex-shrink-0 flex-col items-center justify-center rounded-xl border ${chip(d.date === date, off)}`}>
                  <span className="text-[11px] uppercase">{dayShort(`${d.date}T12:00:00Z`)}</span>
                  <span className="font-oswald text-xl font-semibold">{dayNumber(`${d.date}T12:00:00Z`)}</span>
                  <span className="text-[9px] uppercase">{d.closed ? "fermé" : full ? "complet" : ""}</span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <div>
        <Label>Heure{day ? ` — ${dayLong(`${day.date}T12:00:00Z`)}` : ""}</Label>
        {days && !day ? <div className="text-sm text-[#ffc46b]">Aucun jour libre pour cette durée dans les 3 semaines. Essaie une durée plus courte.</div> : null}
        {day ? (
          <div className="grid grid-cols-4 gap-1.5">
            {day.slots.map((s) => (
              <button key={s.startAt} type="button" disabled={!s.free} onClick={() => setPicked(s.startAt)} aria-pressed={s.startAt === startAt}
                aria-label={`${hourLabel(s.startAt)}${s.free ? "" : ", déjà pris"}`}
                className={`flex min-h-[50px] flex-col items-center justify-center rounded-xl border text-base font-semibold ${chip(s.startAt === startAt, !s.free)}`}>
                <span>{hourLabel(s.startAt)}</span>
                {!s.free ? <span className="text-[10px] font-medium">pris</span> : null}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
