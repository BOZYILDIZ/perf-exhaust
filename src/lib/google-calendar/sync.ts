import 'server-only'
import { getDb } from '@/lib/db'
import { getGoogleCalendarConnection, saveGoogleCalendarSyncToken, saveGoogleCalendarError } from './connection-repo'
import { insertGoogleEvent, updateGoogleEvent, deleteGoogleEvent, listGoogleEvents, GoogleCalendarApiError } from './client'
import {
  buildGoogleEventPayload,
  resolveGoogleEventTimes,
  mapGoogleEventToAppointmentFields,
  hasExternalGoogleChangeSince,
  computeInitialSyncWindow,
  type GoogleEventResource,
} from './event-mapping'
import { logActivityEvent, ACTIVITY_EVENT_TYPES } from '@/lib/activity-events'

/**
 * Synchronisation PERF'EXHAUST → Google (Phase D) — TOUJOURS best-effort :
 * un échec Google Calendar ne doit jamais faire échouer une opération déjà
 * réussie côté Appointment (création/déplacement/annulation), voir mission
 * § 23 "Si Google API est indisponible : OUI, l'Appointment doit réussir."
 * Chaque fonction ici avale ses propres erreurs et les journalise sur
 * l'Appointment (googleCalendarSyncStatus/LastError) plutôt que de les
 * propager à l'appelant.
 */

async function isReadyToSync(): Promise<{ ready: false } | { ready: true; calendarId: string }> {
  const connection = await getGoogleCalendarConnection()
  if (!connection?.refreshToken || !connection.calendarId) return { ready: false }
  return { ready: true, calendarId: connection.calendarId }
}

interface AppointmentForSync {
  id: string
  source: string
  vehicle: string
  customerName: string
  customerPhone: string
  licensePlate: string | null
  prestation: string
  startAt: Date
  endAt: Date
  googleCalendarEventId: string | null
}

/**
 * Pousse (crée ou met à jour) l'événement Google correspondant à un
 * Appointment d'origine PERF'EXHAUST. Ne fait jamais doublon : réutilise
 * `googleCalendarEventId` s'il existe déjà (update), sinon crée (insert) et
 * enregistre le nouvel id — jamais de recherche par titre.
 */
export async function syncAppointmentToGoogle(appointmentId: string): Promise<void> {
  const db = getDb()
  const appointment = await db.appointment.findUnique({
    where: { id: appointmentId },
    select: {
      id: true, source: true, vehicle: true, customerName: true, customerPhone: true,
      licensePlate: true, prestation: true, startAt: true, endAt: true, googleCalendarEventId: true,
    },
  })
  if (!appointment) return
  // Un événement d'origine Google externe n'est jamais repoussé vers Google — il y existe déjà.
  if (appointment.source !== 'PERFEXHAUST') return

  const readiness = await isReadyToSync()
  // Non connecté = pas une erreur, un simple no-op silencieux (comme
  // notifyClient sans email) — aucune tentative, donc aucun statut ERROR.
  if (!readiness.ready) return

  try {
    const payload = buildGoogleEventPayload(appointment as AppointmentForSync)
    const event = appointment.googleCalendarEventId
      ? await updateGoogleEvent(readiness.calendarId, appointment.googleCalendarEventId, payload)
      : await insertGoogleEvent(readiness.calendarId, payload)

    await db.appointment.update({
      where: { id: appointmentId },
      data: {
        googleCalendarEventId: event.id,
        googleCalendarSyncStatus: 'SYNCED',
        googleCalendarUpdatedAt: event.updated ? new Date(event.updated) : new Date(),
        googleCalendarLastError: null,
      },
    })
  } catch (err) {
    const message = err instanceof GoogleCalendarApiError ? err.message : err instanceof Error ? err.message : 'Erreur inconnue'
    console.error(`[google-calendar] Échec de synchro pour le rendez-vous ${appointmentId} (rendez-vous non affecté) :`, err)
    await db.appointment.update({
      where: { id: appointmentId },
      data: { googleCalendarSyncStatus: 'ERROR', googleCalendarLastError: message },
    }).catch(() => undefined)
  }
}

/**
 * Supprime l'événement Google correspondant à un Appointment annulé — choix
 * assumé (mission § 13) : suppression réelle plutôt que `status: cancelled`,
 * pour ne jamais laisser un ancien événement visible bloquer visuellement le
 * planning Google même après annulation. Idempotent (voir deleteGoogleEvent,
 * une 410/404 Google n'est jamais une erreur ici).
 */
export async function cancelAppointmentInGoogle(appointmentId: string): Promise<void> {
  const db = getDb()
  const appointment = await db.appointment.findUnique({
    where: { id: appointmentId },
    select: { id: true, source: true, googleCalendarEventId: true },
  })
  if (!appointment || appointment.source !== 'PERFEXHAUST' || !appointment.googleCalendarEventId) return

  const readiness = await isReadyToSync()
  if (!readiness.ready) return

  try {
    await deleteGoogleEvent(readiness.calendarId, appointment.googleCalendarEventId)
    await db.appointment.update({
      where: { id: appointmentId },
      data: { googleCalendarSyncStatus: 'SYNCED', googleCalendarUpdatedAt: new Date(), googleCalendarLastError: null },
    })
  } catch (err) {
    const message = err instanceof GoogleCalendarApiError ? err.message : err instanceof Error ? err.message : 'Erreur inconnue'
    console.error(`[google-calendar] Échec de suppression Google pour le rendez-vous ${appointmentId} (annulation non affectée) :`, err)
    await db.appointment.update({
      where: { id: appointmentId },
      data: { googleCalendarSyncStatus: 'ERROR', googleCalendarLastError: message },
    }).catch(() => undefined)
  }
}

/**
 * Synchronisation Google → PERF'EXHAUST (Phase E) — polling incrémental via
 * `syncToken` (voir client.ts). PAS de webhook/watch channel (voir décision
 * documentée avec l'utilisateur : best-effort côté Google de toute façon,
 * nécessiterait un renouvellement de canal récurrent en plus). Déclenchée
 * manuellement pour l'instant (bouton "Synchroniser maintenant") — un futur
 * cron appellerait cette même fonction, jamais une copie.
 *
 * RÈGLES IMPORTANTES (voir mission) :
 *  - Un événement Google SANS googleCalendarEventId connu → nouvel
 *    Appointment `source="GOOGLE_EXTERNAL"`, jamais de fausse info client
 *    (email/téléphone toujours vides, voir mapGoogleEventToAppointmentFields).
 *  - Anti-boucle : un événement dont le googleCalendarEventId correspond à
 *    un Appointment `source="PERFEXHAUST"` n'est JAMAIS dupliqué — c'est
 *    l'écho de notre propre poussée. On ne réapplique ses champs que si
 *    hasExternalGoogleChangeSince() détecte un changement réellement externe
 *    (ex. l'admin a déplacé l'heure directement dans l'app Google).
 *  - Suppression côté Google d'un événement `GOOGLE_EXTERNAL` → on annule
 *    l'Appointment correspondant (le créneau redevient libre).
 *  - Suppression côté Google d'un événement `PERFEXHAUST` → on NE SUPPRIME
 *    JAMAIS le rendez-vous métier (source de vérité, voir mission § 22) ;
 *    on signale seulement l'anomalie via googleCalendarSyncStatus="ERROR"
 *    pour que l'admin la remarque et décide.
 */
export interface GoogleCalendarSyncResult {
  ran: boolean
  imported: number
  updated: number
  cancelledExternal: number
  flaggedConflicts: number
  errors: string[]
}

async function findAppointmentByGoogleEventId(googleCalendarEventId: string) {
  return getDb().appointment.findUnique({
    where: { googleCalendarEventId },
    select: { id: true, source: true, status: true, googleCalendarUpdatedAt: true },
  })
}

async function processGoogleEvent(event: GoogleEventResource, result: GoogleCalendarSyncResult): Promise<void> {
  const db = getDb()
  const existing = event.id ? await findAppointmentByGoogleEventId(event.id) : null

  if (event.status === 'cancelled') {
    if (!existing) return // jamais suivi, ou déjà traité — rien à faire
    if (existing.source === 'GOOGLE_EXTERNAL') {
      if (existing.status !== 'CANCELLED') {
        await db.appointment.update({
          where: { id: existing.id },
          data: { status: 'CANCELLED', cancelledAt: new Date(), cancelledBy: 'CUSTOMER' },
        })
        await logActivityEvent({
          appointmentId: existing.id,
          type: ACTIVITY_EVENT_TYPES.APPOINTMENT_REMOVED_FROM_GOOGLE,
          title: 'Événement Google Calendar supprimé — créneau libéré',
          actor: 'system',
        })
        result.cancelledExternal++
      }
      return
    }
    // source === "PERFEXHAUST" : jamais annulé automatiquement, voir doc ci-dessus.
    await db.appointment.update({
      where: { id: existing.id },
      data: { googleCalendarSyncStatus: 'ERROR', googleCalendarLastError: 'Événement supprimé côté Google Calendar — vérifiez ce rendez-vous.' },
    })
    result.flaggedConflicts++
    return
  }

  const times = resolveGoogleEventTimes(event)
  if (!times) return // événement sans horaire exploitable (ne devrait pas arriver, garde défensive)

  if (existing) {
    if (existing.source === 'PERFEXHAUST') {
      const currentUpdated = event.updated ? new Date(event.updated) : null
      if (!currentUpdated || !hasExternalGoogleChangeSince(currentUpdated, existing.googleCalendarUpdatedAt)) {
        return // écho de notre propre poussée — anti-boucle, aucune écriture
      }
      // Modifié directement dans Google Calendar — on applique le nouvel horaire au RDV métier, sans le recréer.
      await db.appointment.update({
        where: { id: existing.id },
        data: { startAt: times.startAt, endAt: times.endAt, googleCalendarUpdatedAt: currentUpdated, googleCalendarSyncStatus: 'SYNCED', googleCalendarLastError: null },
      })
      await logActivityEvent({
        appointmentId: existing.id,
        type: ACTIVITY_EVENT_TYPES.APPOINTMENT_UPDATED_FROM_GOOGLE,
        title: 'Horaire modifié directement depuis Google Calendar',
        actor: 'system',
      })
      result.updated++
      return
    }

    // source === "GOOGLE_EXTERNAL" : mise à jour normale des champs si changement réel.
    const currentUpdated = event.updated ? new Date(event.updated) : null
    if (currentUpdated && !hasExternalGoogleChangeSince(currentUpdated, existing.googleCalendarUpdatedAt)) return
    const fields = mapGoogleEventToAppointmentFields(event, times.startAt, times.endAt)
    await db.appointment.update({
      where: { id: existing.id },
      data: { vehicle: fields.vehicle, customerName: fields.customerName, startAt: fields.startAt, endAt: fields.endAt, googleCalendarUpdatedAt: fields.googleCalendarUpdatedAt },
    })
    result.updated++
    return
  }

  // Nouvel événement externe — jamais de fausse info client (voir mapGoogleEventToAppointmentFields).
  const fields = mapGoogleEventToAppointmentFields(event, times.startAt, times.endAt)
  const created = await db.appointment.create({
    data: {
      source: 'GOOGLE_EXTERNAL',
      quoteRequestId: null,
      customerName: fields.customerName,
      customerEmail: null,
      customerPhone: '',
      vehicle: fields.vehicle,
      startAt: fields.startAt,
      endAt: fields.endAt,
      durationMinutes: Math.round((fields.endAt.getTime() - fields.startAt.getTime()) / 60000),
      status: 'CONFIRMED',
      googleCalendarEventId: fields.googleCalendarEventId,
      googleCalendarUpdatedAt: fields.googleCalendarUpdatedAt,
      googleCalendarSyncStatus: 'SYNCED',
    },
  })
  await logActivityEvent({
    appointmentId: created.id,
    type: ACTIVITY_EVENT_TYPES.APPOINTMENT_IMPORTED_FROM_GOOGLE,
    title: `Événement Google Calendar importé — ${fields.vehicle}`,
    actor: 'system',
  })
  result.imported++
}

async function fetchAllPages(calendarId: string, opts: { syncToken?: string; timeMin?: string; timeMax?: string }): Promise<{ items: GoogleEventResource[]; nextSyncToken?: string }> {
  const items: GoogleEventResource[] = []
  let pageToken: string | undefined
  let nextSyncToken: string | undefined
  do {
    const page = await listGoogleEvents(calendarId, { ...opts, pageToken })
    items.push(...page.items)
    pageToken = page.nextPageToken
    if (page.nextSyncToken) nextSyncToken = page.nextSyncToken
  } while (pageToken)
  return { items, nextSyncToken }
}

/** Point d'entrée manuel ("Synchroniser maintenant") — jamais appelé par un cron pour l'instant. */
export async function pullGoogleCalendarChanges(now: Date = new Date()): Promise<GoogleCalendarSyncResult> {
  const result: GoogleCalendarSyncResult = { ran: true, imported: 0, updated: 0, cancelledExternal: 0, flaggedConflicts: 0, errors: [] }
  const connection = await getGoogleCalendarConnection()
  if (!connection?.refreshToken || !connection.calendarId) {
    result.ran = false
    return result
  }

  try {
    let page: { items: GoogleEventResource[]; nextSyncToken?: string }
    if (connection.syncToken) {
      try {
        page = await fetchAllPages(connection.calendarId, { syncToken: connection.syncToken })
      } catch (err) {
        if (err instanceof GoogleCalendarApiError && err.status === 410) {
          // syncToken expiré/invalide côté Google — resynchronisation complète ponctuelle (jamais un plantage).
          const window = computeInitialSyncWindow(now)
          page = await fetchAllPages(connection.calendarId, window)
        } else {
          throw err
        }
      }
    } else {
      const window = computeInitialSyncWindow(now)
      page = await fetchAllPages(connection.calendarId, window)
    }

    for (const event of page.items) {
      try {
        await processGoogleEvent(event, result)
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erreur inconnue'
        result.errors.push(`événement ${event.id ?? '?'} : ${message}`)
        console.error(`[google-calendar] Échec de traitement d'un événement lors du pull (les autres événements continuent) :`, err)
      }
    }

    await saveGoogleCalendarSyncToken(page.nextSyncToken ?? connection.syncToken ?? null)
  } catch (err) {
    const message = err instanceof GoogleCalendarApiError ? err.message : err instanceof Error ? err.message : 'Erreur inconnue'
    console.error('[google-calendar] Échec du pull de synchronisation :', err)
    await saveGoogleCalendarError(message).catch(() => undefined)
    result.errors.push(message)
  }

  return result
}
