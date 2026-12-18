import 'server-only'
import { getAgendaSettings } from '@/lib/agenda/settings'

/** Les 4 durées proposées partout dans l'admin simplifié — demi-journée et journée suivent les réglages de l'agenda. */
export async function getDurationOptions() {
  const s = await getAgendaSettings()
  return [
    { label: '1 h', minutes: 60 },
    { label: '2 h', minutes: 120 },
    { label: 'Demi-j.', minutes: s.halfDayDurationMinutes },
    { label: 'Journée', minutes: s.fullDayDurationMinutes },
  ]
}
