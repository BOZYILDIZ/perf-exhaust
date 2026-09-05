import 'server-only'
import { getDb } from '@/lib/db'
import { getGoogleCalendarConnection } from './connection-repo'
import { insertGoogleEvent, updateGoogleEvent, deleteGoogleEvent, GoogleCalendarApiError } from './client'
import { buildGoogleEventPayload } from './event-mapping'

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
  notes: string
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
      licensePlate: true, notes: true, startAt: true, endAt: true, googleCalendarEventId: true,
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
