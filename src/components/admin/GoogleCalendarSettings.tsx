"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { CalendarDays, CheckCircle, XCircle, AlertCircle, Loader2, PlugZap, Unplug, RefreshCw } from "lucide-react";

interface StatusResponse {
  appConfigured: boolean;
  connected: boolean;
  connectedAccountEmail: string | null;
  calendarId: string | null;
  calendarName: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
}

const label = "block text-xs font-bold tracking-widest uppercase text-gray-400 mb-2";
const input = "w-full bg-transparent border border-gray-800 text-white text-sm px-4 py-2.5 focus:outline-none focus:border-brand-500 transition-colors placeholder-gray-700";

function frDateTime(iso: string): string {
  return new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}

/**
 * Section « Google Calendar » de /admin/settings — composant autonome (même
 * principe que PushNotificationSettings) : l'état de connexion est global au
 * compte Google connecté (pas un réglage du site), lu/écrit via ses propres
 * routes dédiées, jamais via PUT /api/admin/settings.
 */
export default function GoogleCalendarSettings() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [calendarIdInput, setCalendarIdInput] = useState("");
  const [calendarNameInput, setCalendarNameInput] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [syncResult, setSyncResult] = useState<{ imported: number; updated: number; cancelledExternal: number; flaggedConflicts: number; errors: string[] } | null>(null);

  const load = async () => {
    try {
      const res = await fetch("/api/admin/google-calendar/status");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lecture impossible");
      setStatus(data);
      setCalendarIdInput(data.calendarId ?? "");
      setCalendarNameInput(data.calendarName ?? "");
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Erreur réseau." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      await load();
      // Message de retour du callback OAuth (voir /api/admin/google-calendar/oauth/callback) — affiché une fois puis nettoyé de l'URL.
      const result = searchParams.get("google_calendar");
      if (result === "connected") {
        setMsg({ type: "ok", text: "Google Calendar connecté avec succès." });
        router.replace(pathname);
      } else if (result === "error") {
        setMsg({ type: "err", text: searchParams.get("google_calendar_message") || "Échec de la connexion Google Calendar." });
        router.replace(pathname);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveTarget = async () => {
    setBusy("target");
    setMsg(null);
    try {
      const res = await fetch("/api/admin/google-calendar/target", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ calendarId: calendarIdInput.trim(), calendarName: calendarNameInput.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Enregistrement impossible");
      setMsg({ type: "ok", text: "Calendrier enregistré." });
      await load();
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Erreur réseau." });
    } finally {
      setBusy(null);
    }
  };

  const disconnect = async () => {
    if (!window.confirm("Déconnecter Google Calendar ? La synchronisation s'arrêtera, mais aucun rendez-vous existant ne sera supprimé.")) return;
    setBusy("disconnect");
    setMsg(null);
    try {
      const res = await fetch("/api/admin/google-calendar/disconnect", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Déconnexion impossible");
      setMsg({ type: "ok", text: "Google Calendar déconnecté." });
      await load();
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Erreur réseau." });
    } finally {
      setBusy(null);
    }
  };

  const testConnection = async () => {
    setBusy("test");
    setMsg(null);
    try {
      const res = await fetch("/api/admin/google-calendar/test", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Échec du test");
      setMsg({ type: "ok", text: `Connexion OK — calendrier « ${data.calendarSummary} » accessible.` });
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Erreur réseau." });
    } finally {
      setBusy(null);
    }
  };

  const syncNow = async () => {
    setBusy("sync");
    setMsg(null);
    setSyncResult(null);
    try {
      const res = await fetch("/api/admin/google-calendar/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Échec de la synchronisation");
      setSyncResult({ imported: data.imported, updated: data.updated, cancelledExternal: data.cancelledExternal, flaggedConflicts: data.flaggedConflicts, errors: data.errors });
      setMsg({ type: data.errors?.length ? "err" : "ok", text: data.errors?.length ? `Synchronisation terminée avec ${data.errors.length} erreur(s) — voir le détail.` : "Synchronisation terminée." });
      await load();
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Erreur réseau." });
    } finally {
      setBusy(null);
    }
  };

  if (loading) {
    return (
      <div>
        <h2 className="text-white font-bold text-sm tracking-widest uppercase mb-4 pb-2 border-b border-[#1e1e1e]">Google Calendar</h2>
        <Loader2 size={16} className="animate-spin text-gray-500" />
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-white font-bold text-sm tracking-widest uppercase mb-4 pb-2 border-b border-[#1e1e1e] flex items-center gap-2">
        <CalendarDays size={15} className="text-brand-400" /> Google Calendar
      </h2>

      {!status?.appConfigured && (
        <p className="text-sm px-4 py-2.5 border flex items-center gap-2 mb-4 text-orange-400 border-orange-500/25 bg-orange-500/5">
          <AlertCircle size={15} className="flex-shrink-0" /> Non configuré : GOOGLE_CALENDAR_CLIENT_ID/SECRET absentes (variables Vercel).
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
        <div>
          <span className={label}>Compte</span>
          <p className="text-white text-sm">{status?.connectedAccountEmail ?? "—"}</p>
        </div>
        <div>
          <span className={label}>État</span>
          <p className={`text-sm font-bold flex items-center gap-1.5 ${status?.connected ? "text-green-400" : "text-gray-500"}`}>
            {status?.connected ? <CheckCircle size={14} /> : <XCircle size={14} />}
            {status?.connected ? "Connecté" : "Non connecté"}
          </p>
        </div>
        <div>
          <span className={label}>Calendrier</span>
          <p className="text-white text-sm">{status?.calendarName || status?.calendarId || "—"}</p>
        </div>
        <div>
          <span className={label}>Dernière synchro</span>
          <p className="text-gray-300 text-sm">{status?.lastSyncedAt ? frDateTime(status.lastSyncedAt) : "Jamais"}</p>
        </div>
      </div>

      {status?.lastError && (
        <p className="text-sm px-4 py-2.5 border flex items-center gap-2 mb-4 text-red-400 border-red-500/25 bg-red-500/5">
          <AlertCircle size={15} className="flex-shrink-0" /> {status.lastError}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
        <div>
          <label className={label} htmlFor="gc-calendar-id">ID du calendrier Google</label>
          <input
            id="gc-calendar-id"
            className={input}
            value={calendarIdInput}
            onChange={(e) => setCalendarIdInput(e.target.value)}
            placeholder="xxxxxxxx@group.calendar.google.com"
          />
        </div>
        <div>
          <label className={label} htmlFor="gc-calendar-name">Nom affiché (facultatif)</label>
          <input
            id="gc-calendar-name"
            className={input}
            value={calendarNameInput}
            onChange={(e) => setCalendarNameInput(e.target.value)}
            placeholder="PERF'EXHAUST — Atelier"
          />
        </div>
      </div>

      {msg && (
        <p className={`text-sm px-4 py-2.5 border flex items-center gap-2 mb-4 ${msg.type === "ok" ? "text-green-400 border-green-500/25 bg-green-500/5" : "text-red-400 border-red-500/25 bg-red-500/5"}`}>
          {msg.type === "ok" ? <CheckCircle size={15} /> : <AlertCircle size={15} />} {msg.text}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy !== null || !calendarIdInput.trim()}
          onClick={saveTarget}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-bold uppercase tracking-wider text-gray-300 border border-gray-700 hover:border-gray-500 disabled:opacity-40 transition-colors"
        >
          {busy === "target" ? <Loader2 size={13} className="animate-spin" /> : null} Enregistrer le calendrier
        </button>

        {!status?.connected ? (
          <a
            href="/api/admin/google-calendar/connect"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 min-h-[44px] text-xs font-bold uppercase tracking-wider text-white"
            style={{ background: "linear-gradient(135deg, #1266ea, #0d54c8)" }}
          >
            <PlugZap size={13} /> Connecter
          </a>
        ) : (
          <button
            type="button"
            disabled={busy !== null}
            onClick={disconnect}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-bold uppercase tracking-wider text-red-300 border border-red-500/30 hover:border-red-400 disabled:opacity-40 transition-colors"
          >
            {busy === "disconnect" ? <Loader2 size={13} className="animate-spin" /> : <Unplug size={13} />} Déconnecter
          </button>
        )}

        <button
          type="button"
          disabled={busy !== null || !status?.connected}
          onClick={testConnection}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-bold uppercase tracking-wider text-gray-300 border border-gray-700 hover:border-gray-500 disabled:opacity-40 transition-colors"
        >
          {busy === "test" ? <Loader2 size={13} className="animate-spin" /> : null} Tester la connexion
        </button>

        <button
          type="button"
          disabled={busy !== null || !status?.connected || !status?.calendarId}
          onClick={syncNow}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-bold uppercase tracking-wider text-gray-300 border border-gray-700 hover:border-gray-500 disabled:opacity-40 transition-colors"
        >
          {busy === "sync" ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Synchroniser maintenant
        </button>
      </div>

      {syncResult && (
        <div className="mt-4 text-sm text-gray-300 space-y-1">
          <p>{syncResult.imported} importé(s) · {syncResult.updated} mis à jour · {syncResult.cancelledExternal} annulé(s) (créneau libéré) · {syncResult.flaggedConflicts} signalé(s) pour vérification</p>
          {syncResult.errors.length > 0 && (
            <ul className="text-red-400 text-xs list-disc list-inside">
              {syncResult.errors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          )}
        </div>
      )}

      <p className="text-gray-700 text-[11px] mt-3 flex items-center gap-1.5">
        <RefreshCw size={11} className="flex-shrink-0" /> Aucun cron n&apos;est activé — la synchronisation reste manuelle pour l&apos;instant.
      </p>
    </div>
  );
}
