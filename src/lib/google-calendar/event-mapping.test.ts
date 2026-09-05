/**
 * Tests déterministes des fonctions pures de mapping Google Calendar —
 * aucun accès réseau/DB. Couvre : construction titre/description (jamais
 * d'info sensible superflue), résolution événement externe → Appointment
 * (jamais de fausse info client), et la règle anti-boucle.
 *
 *   npx tsx src/lib/google-calendar/event-mapping.test.ts
 */
import {
  buildGoogleEventTitle,
  buildGoogleEventDescription,
  mapGoogleEventToAppointmentFields,
  hasExternalGoogleChangeSince,
  resolveGoogleEventTimes,
  computeInitialSyncWindow,
  type AppointmentForGoogleEvent,
} from './event-mapping'

let passed = 0
let failed = 0
function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    passed++
    console.log(`PASS — ${name}`)
  } else {
    failed++
    console.log(`FAIL — ${name}${detail ? ' :: ' + detail : ''}`)
  }
}

const BASE: AppointmentForGoogleEvent = {
  id: 'appt_123',
  vehicle: 'BMW M240i',
  customerName: 'Jean Dupont',
  customerPhone: '0612345678',
  licensePlate: 'AA-123-AA',
  prestation: 'Ligne inox',
  startAt: new Date('2026-09-10T09:00:00.000Z'),
  endAt: new Date('2026-09-10T11:00:00.000Z'),
}

// ===== buildGoogleEventTitle =====

check('véhicule + motif → "Véhicule — Motif"', buildGoogleEventTitle(BASE) === 'BMW M240i — Ligne inox')
check('véhicule sans motif → juste le véhicule', buildGoogleEventTitle({ ...BASE, prestation: '' }) === 'BMW M240i')
check('véhicule vide → repli générique "RDV PERF\'EXHAUST"', buildGoogleEventTitle({ ...BASE, vehicle: '  ', prestation: '' }) === 'RDV PERF\'EXHAUST')

// ===== buildGoogleEventDescription =====

check('description contient le prénom uniquement, jamais le nom complet', (() => {
  const d = buildGoogleEventDescription(BASE)
  return d.includes('Client : Jean') && !d.includes('Dupont')
})())
check('description contient le téléphone', buildGoogleEventDescription(BASE).includes('0612345678'))
check('description contient l\'immatriculation', buildGoogleEventDescription(BASE).includes('AA-123-AA'))
check('description contient la référence interne (id Appointment)', buildGoogleEventDescription(BASE).includes('appt_123'))
check('description ne contient jamais d\'email ni d\'adresse (champs absents du type d\'entrée, vérifie l\'absence de toute mention)', !buildGoogleEventDescription(BASE).toLowerCase().includes('email') && !buildGoogleEventDescription(BASE).toLowerCase().includes('adresse'))
check('immatriculation absente → ligne omise, pas "Immatriculation : null"', !buildGoogleEventDescription({ ...BASE, licensePlate: null }).includes('null'))
check('téléphone vide (RDV manuel sans tel renseigné n\'existe pas en pratique mais robustesse) → ligne omise', !buildGoogleEventDescription({ ...BASE, customerPhone: '' }).includes('Téléphone :'))

// ===== mapGoogleEventToAppointmentFields =====

check('événement externe avec titre → vehicle ET customerName reprennent le titre brut (jamais un vrai nom inventé)', (() => {
  const start = new Date('2026-09-11T14:00:00.000Z')
  const end = new Date('2026-09-11T18:00:00.000Z')
  const fields = mapGoogleEventToAppointmentFields({ id: 'gcal_1', summary: 'BMW M4 — ligne complète', updated: '2026-09-05T10:00:00.000Z' }, start, end)
  return fields.vehicle === 'BMW M4 — ligne complète' && fields.customerName === 'BMW M4 — ligne complète' && fields.googleCalendarEventId === 'gcal_1'
})())
check('événement externe sans titre → repli générique, jamais vide', (() => {
  const fields = mapGoogleEventToAppointmentFields({ id: 'gcal_2' }, new Date(), new Date())
  return fields.vehicle === 'Événement Google Calendar'
})())
check('googleCalendarUpdatedAt résolu depuis `updated` si présent', (() => {
  const fields = mapGoogleEventToAppointmentFields({ id: 'gcal_3', updated: '2026-09-05T10:00:00.000Z' }, new Date(), new Date())
  return fields.googleCalendarUpdatedAt?.toISOString() === '2026-09-05T10:00:00.000Z'
})())
check('googleCalendarUpdatedAt null si `updated` absent', mapGoogleEventToAppointmentFields({ id: 'gcal_4' }, new Date(), new Date()).googleCalendarUpdatedAt === null)

// ===== hasExternalGoogleChangeSince (anti-boucle) =====

check('jamais synchronisé auparavant (lastKnown null) → considéré comme un changement externe', hasExternalGoogleChangeSince(new Date('2026-09-05T10:00:00.000Z'), null) === true)
check('même horodatage (on vient de pousser nous-mêmes) → PAS un changement externe, anti-boucle', hasExternalGoogleChangeSince(new Date('2026-09-05T10:00:00.000Z'), new Date('2026-09-05T10:00:00.000Z')) === false)
check('horodatage Google plus récent que le dernier connu → changement externe réel', hasExternalGoogleChangeSince(new Date('2026-09-05T10:05:00.000Z'), new Date('2026-09-05T10:00:00.000Z')) === true)
check('horodatage Google plus ANCIEN que le dernier connu (ne devrait pas arriver mais défensif) → pas de changement', hasExternalGoogleChangeSince(new Date('2026-09-05T09:55:00.000Z'), new Date('2026-09-05T10:00:00.000Z')) === false)

// ===== resolveGoogleEventTimes =====

check('événement horodaté (dateTime) → bornes exactes', (() => {
  const r = resolveGoogleEventTimes({ start: { dateTime: '2026-09-10T09:00:00.000Z' }, end: { dateTime: '2026-09-10T11:00:00.000Z' } })
  return r?.startAt.toISOString() === '2026-09-10T09:00:00.000Z' && r?.endAt.toISOString() === '2026-09-10T11:00:00.000Z'
})())
check('événement journée entière (date seul, 1 jour) → minuit Paris du jour au minuit Paris du lendemain (end.date exclusif)', (() => {
  const r = resolveGoogleEventTimes({ start: { date: '2026-09-10' }, end: { date: '2026-09-11' } })
  // 2026-09-10 est en heure d'été (UTC+2) → minuit Paris = 22:00 UTC la veille.
  return r?.startAt.toISOString() === '2026-09-09T22:00:00.000Z' && r?.endAt.toISOString() === '2026-09-10T22:00:00.000Z'
})())
check('événement sans aucun horaire exploitable → null (garde défensive)', resolveGoogleEventTimes({}) === null)

// ===== computeInitialSyncWindow =====

check('fenêtre initiale : timeMin ~30 jours avant maintenant', (() => {
  const now = new Date('2026-09-05T12:00:00.000Z')
  const w = computeInitialSyncWindow(now)
  const diffDays = (now.getTime() - new Date(w.timeMin).getTime()) / 86_400_000
  return Math.round(diffDays) === 30
})())
check('fenêtre initiale : timeMax ~6 mois après maintenant, jamais plusieurs années', (() => {
  const now = new Date('2026-09-05T12:00:00.000Z')
  const w = computeInitialSyncWindow(now)
  const diffDays = (new Date(w.timeMax).getTime() - now.getTime()) / 86_400_000
  return diffDays > 170 && diffDays < 200
})())

console.log(`\n=== ${passed}/${passed + failed} tests réussis ===`)
if (failed > 0) process.exit(1)
