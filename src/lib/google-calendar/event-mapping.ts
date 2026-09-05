/**
 * Construction du contenu d'un événement Google Calendar à partir d'un
 * Appointment, et l'inverse (événement Google externe → champs Appointment)
 * — fonctions PURES, aucun accès réseau/DB, testables sans base (voir
 * event-mapping.test.ts). La décision de CE QUI est envoyé à Google est
 * volontairement centralisée ici : jamais d'information sensible superflue
 * (email, adresse de facturation) dans un événement de calendrier, qui peut
 * être vu sur un téléphone partagé/notifications verrouillées.
 */
import { parisWallTimeToUtc } from '@/lib/agenda/timezone'

export interface AppointmentForGoogleEvent {
  id: string
  vehicle: string
  customerName: string
  customerPhone: string
  licensePlate: string | null
  prestation: string
  startAt: Date
  endAt: Date
}

export interface GoogleEventPayload {
  summary: string
  description: string
  start: { dateTime: string }
  end: { dateTime: string }
}

/** "BMW M240i — Ligne inox" si un motif est renseigné, sinon juste le véhicule, sinon repli générique. */
export function buildGoogleEventTitle(appointment: Pick<AppointmentForGoogleEvent, 'vehicle' | 'prestation'>): string {
  const vehicle = appointment.vehicle.trim()
  const motif = appointment.prestation.trim()
  if (!vehicle) return 'RDV PERF\'EXHAUST'
  return motif ? `${vehicle} — ${motif}` : vehicle
}

/**
 * Prénom uniquement (jamais le nom complet), téléphone, immatriculation,
 * prestation, référence interne — jamais l'email ni l'adresse, et surtout
 * jamais `Appointment.notes` (strictement interne atelier) : seul
 * `prestation` (client-facing par construction) alimente cette description.
 */
export function buildGoogleEventDescription(appointment: AppointmentForGoogleEvent): string {
  const firstName = appointment.customerName.split(' ')[0] || appointment.customerName
  const lines = [
    'PERF\'EXHAUST',
    firstName ? `Client : ${firstName}` : null,
    appointment.customerPhone ? `Téléphone : ${appointment.customerPhone}` : null,
    appointment.licensePlate ? `Immatriculation : ${appointment.licensePlate}` : null,
    appointment.prestation.trim() ? `Prestation : ${appointment.prestation.trim()}` : null,
    `Référence interne : ${appointment.id}`,
  ].filter((line): line is string => Boolean(line))
  return lines.join('\n')
}

export function buildGoogleEventPayload(appointment: AppointmentForGoogleEvent): GoogleEventPayload {
  return {
    summary: buildGoogleEventTitle(appointment),
    description: buildGoogleEventDescription(appointment),
    start: { dateTime: appointment.startAt.toISOString() },
    end: { dateTime: appointment.endAt.toISOString() },
  }
}

export interface GoogleEventResource {
  id: string
  status?: string // "confirmed" | "cancelled" | ...
  summary?: string
  start?: { dateTime?: string; date?: string } // `date` seul = événement "journée entière"
  end?: { dateTime?: string; date?: string }
  updated?: string
}

/**
 * Champs Appointment à créer/mettre à jour pour un événement Google externe
 * — jamais de fausse info client : `customerEmail` reste toujours null,
 * `customerPhone` toujours vide, `customerName` reprend uniquement le titre
 * brut Google (jamais interprété comme un vrai nom). Un événement "journée
 * entière" (`start.date` sans `dateTime`) est traité en 00:00→23:59 Europe
 * Paris — voir appelant pour la conversion de fuseau exacte, cette fonction
 * reste pure et reçoit déjà des Date résolues.
 */
export interface ExternalAppointmentFields {
  vehicle: string
  customerName: string
  startAt: Date
  endAt: Date
  googleCalendarEventId: string
  googleCalendarUpdatedAt: Date | null
}

/**
 * Résout les bornes réelles [start, end) d'un événement Google — gère aussi
 * bien un événement horodaté (`dateTime`) qu'un événement "journée entière"
 * (`date` seul, ex. "2026-09-10"). Pour ce dernier, `end.date` est EXCLUSIF
 * par convention Google (un événement d'1 jour a `start.date=J`,
 * `end.date=J+1`) — minuit Europe/Paris de cette date exclusive est donc
 * directement la bonne borne de fin, sans calcul supplémentaire.
 */
export function resolveGoogleEventTimes(event: Pick<GoogleEventResource, 'start' | 'end'>): { startAt: Date; endAt: Date } | null {
  if (event.start?.dateTime && event.end?.dateTime) {
    return { startAt: new Date(event.start.dateTime), endAt: new Date(event.end.dateTime) }
  }
  if (event.start?.date && event.end?.date) {
    return { startAt: parisWallTimeToUtc(event.start.date, '00:00'), endAt: parisWallTimeToUtc(event.end.date, '00:00') }
  }
  return null
}

export function mapGoogleEventToAppointmentFields(event: GoogleEventResource, resolvedStart: Date, resolvedEnd: Date): ExternalAppointmentFields {
  const title = event.summary?.trim() || 'Événement Google Calendar'
  return {
    vehicle: title,
    customerName: title,
    startAt: resolvedStart,
    endAt: resolvedEnd,
    googleCalendarEventId: event.id,
    googleCalendarUpdatedAt: event.updated ? new Date(event.updated) : null,
  }
}

/**
 * true si le `updated` actuellement renvoyé par Google est strictement plus
 * récent que la dernière valeur connue par PERF'EXHAUST — c'est TOUT le
 * mécanisme anti-boucle : si égal, la modification vient de nous (on vient
 * de la pousser et de recevoir cette valeur en retour), on ne réapplique
 * jamais un changement qu'on a soi-même causé.
 */
export function hasExternalGoogleChangeSince(currentGoogleUpdated: Date, lastKnownUpdatedAt: Date | null): boolean {
  if (!lastKnownUpdatedAt) return true
  return currentGoogleUpdated.getTime() > lastKnownUpdatedAt.getTime()
}

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Fenêtre d'import raisonnable pour la toute PREMIÈRE synchronisation
 * (aucun syncToken encore connu) — voir mission § 21 : jamais plusieurs
 * années d'historique. Les synchros suivantes utilisent le syncToken
 * incrémental de Google, qui ignore ces bornes.
 */
export function computeInitialSyncWindow(now: Date): { timeMin: string; timeMax: string } {
  const timeMin = new Date(now.getTime() - 30 * DAY_MS)
  const timeMax = new Date(now.getTime() + 183 * DAY_MS) // ~6 mois
  return { timeMin: timeMin.toISOString(), timeMax: timeMax.toISOString() }
}
