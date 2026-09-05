import 'server-only'
import { getValidGoogleAccessToken } from './oauth'
import { GOOGLE_CALENDAR_API_BASE } from './config'
import type { GoogleEventPayload, GoogleEventResource } from './event-mapping'

/**
 * Client HTTP centralisé pour Google Calendar API v3 — seul point d'entrée
 * réseau de toute l'intégration. Jamais de journalisation du token d'accès
 * ni du refresh token. Toujours côté serveur (`import 'server-only'`).
 */

export class GoogleCalendarApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
    this.name = 'GoogleCalendarApiError'
  }
}

function loggablePath(path: string): string {
  return path.split('?')[0]
}

async function request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const accessToken = await getValidGoogleAccessToken()
  const started = Date.now()
  const res = await fetch(`${GOOGLE_CALENDAR_API_BASE}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  })
  console.log(`[google-calendar] ${init.method ?? 'GET'} ${loggablePath(path)} → ${res.status} (${Date.now() - started}ms)`)

  if (res.status === 204) return undefined as T
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new GoogleCalendarApiError(res.status, `Google Calendar API (HTTP ${res.status})${body ? ` : ${body.slice(0, 300)}` : ''}`)
  }
  return res.json()
}

/** Vérifie que le calendrier existe et est accessible — utilisé par "Tester la connexion". */
export async function getGoogleCalendar(calendarId: string): Promise<{ id: string; summary: string }> {
  return request(`/calendars/${encodeURIComponent(calendarId)}`)
}

export async function insertGoogleEvent(calendarId: string, payload: GoogleEventPayload): Promise<GoogleEventResource> {
  return request(`/calendars/${encodeURIComponent(calendarId)}/events`, { method: 'POST', body: payload })
}

export async function updateGoogleEvent(calendarId: string, eventId: string, payload: GoogleEventPayload): Promise<GoogleEventResource> {
  return request(`/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`, { method: 'PUT', body: payload })
}

/** Suppression réelle (pas juste "cancelled") — voir mission § 13, choix documenté dans sync.ts. */
export async function deleteGoogleEvent(calendarId: string, eventId: string): Promise<void> {
  try {
    await request(`/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`, { method: 'DELETE' })
  } catch (err) {
    // 410 Gone = déjà supprimé côté Google (ex. supprimé manuellement entre-temps) — jamais une erreur pour l'appelant, idempotent par nature.
    if (err instanceof GoogleCalendarApiError && (err.status === 410 || err.status === 404)) return
    throw err
  }
}

export interface GoogleEventsListPage {
  items: GoogleEventResource[]
  nextPageToken?: string
  nextSyncToken?: string
}

/**
 * Liste incrémentale — sans `syncToken`, effectue une synchro complète
 * initiale (voir sync.ts pour la fenêtre d'import raisonnable appliquée via
 * `timeMin`/`timeMax` lors de ce premier appel uniquement). Avec un
 * `syncToken` valide, ne renvoie QUE les événements modifiés/supprimés
 * depuis le dernier appel — c'est le mécanisme qui rend le polling
 * quasi-gratuit. Un syncToken expiré/invalide lève une 410 (voir sync.ts,
 * qui doit alors relancer une synchro complète).
 */
export async function listGoogleEvents(
  calendarId: string,
  opts: { syncToken?: string; timeMin?: string; timeMax?: string; pageToken?: string } = {}
): Promise<GoogleEventsListPage> {
  const params = new URLSearchParams({ singleEvents: 'true' })
  if (opts.syncToken) params.set('syncToken', opts.syncToken)
  if (opts.timeMin) params.set('timeMin', opts.timeMin)
  if (opts.timeMax) params.set('timeMax', opts.timeMax)
  if (opts.pageToken) params.set('pageToken', opts.pageToken)
  return request(`/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`)
}
