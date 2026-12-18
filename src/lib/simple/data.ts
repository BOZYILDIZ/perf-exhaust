import 'server-only'
import { getDb } from '@/lib/db'
import { rearDiffuserLabel } from '@/lib/quote-request-options'
import type { WorkshopPhoto } from '@/lib/agenda/workshop-photos'

/**
 * Lecture des données de l'admin simplifié — AUCUNE nouvelle colonne en
 * base : les 4 étapes de l'interface sont déduites des statuts existants.
 *
 *  - « À appeler »  : demande (QuoteRequest) sans rendez-vous, pas classée
 *                     (statut commercial avant ACCEPTE inclus, jamais REFUSE/ARCHIVE).
 *  - « Mes RDV »    : rendez-vous actif (PENDING/CONFIRMED) pas encore terminé à l'atelier.
 *  - « Terminés »   : rendez-vous actif dont l'atelier a fini (workshopStatus
 *                     TERMINE/RESTITUE) → il reste la facture à faire.
 *  - « Historique » : facture faite (status COMPLETED), annulé, absent,
 *                     ou demande classée sans suite (REFUSE/ARCHIVE).
 *
 * « Facture faite » = status COMPLETED + workshopStatus RESTITUE (voir
 * /api/admin/simple/appointments/[id]/invoice-done) : la demande d'avis
 * Google part ensuite automatiquement (src/lib/agenda/review-request.ts).
 */

export const LEAD_STATUSES = ['NOUVELLE', 'A_CONTACTER', 'DEVIS_EN_PREPARATION', 'DEVIS_ENVOYE', 'EN_ATTENTE_CLIENT', 'ACCEPTE'] as const
const ACTIVE = ['PENDING', 'CONFIRMED']
const WORKSHOP_DONE = ['TERMINE', 'RESTITUE']

export interface SimpleLead {
  id: string
  name: string
  vehicle: string
  project: string
  message: string
  phone: string
  email: string
  receivedAt: string
  details: string[]
  photos: { url: string; label: string }[]
  notes: string
}

export interface SimpleAppointment {
  id: string
  quoteRequestId: string | null
  name: string
  vehicle: string
  phone: string
  email: string
  startAt: string
  endAt: string
  durationMinutes: number
  message: string
  notes: string
  workshopStatus: string | null
  vehicleReadyNotifiedAt: string | null
  photosAvant: WorkshopPhoto[]
  photosApres: WorkshopPhoto[]
  realisationId: string | null
  address: string
  /** Client déjà présent dans Pennylane (créé automatiquement via le site, ou retrouvé par email/téléphone pour un RDV manuel). */
  inPennylane: boolean
}

export interface SimpleHistoryItem {
  key: string
  name: string
  vehicle: string
  date: string
  status: 'Terminé' | 'Annulé' | 'Absent' | 'Sans suite'
  href: string | null
}

const leadSelect = {
  id: true, prenom: true, nom: true, marque: true, modele: true, annee: true, motorisation: true, licensePlate: true,
  typeProjet: true, sonorite: true, rearDiffuser: true, message: true, telephone: true, email: true, createdAt: true,
  photos: true, notes: true,
} as const

type LeadRow = {
  id: string; prenom: string; nom: string; marque: string; modele: string; annee: string; motorisation: string | null
  licensePlate: string | null; typeProjet: string; sonorite: string; rearDiffuser: string; message: string
  telephone: string; email: string; createdAt: Date; photos: unknown; notes: string
}

function toLead(q: LeadRow): SimpleLead {
  const details = [
    q.sonorite && `Sonorité : ${q.sonorite}`,
    q.rearDiffuser && `Diffuseur : ${rearDiffuserLabel(q.rearDiffuser).toLowerCase()}`,
    q.motorisation && `Moteur : ${q.motorisation}`,
    q.licensePlate && `Plaque : ${q.licensePlate}`,
  ].filter(Boolean) as string[]
  const photos = Array.isArray(q.photos)
    ? (q.photos as { url?: string; name?: string; slot?: string }[]).filter((p) => p.url).map((p) => ({ url: p.url as string, label: p.slot ?? p.name ?? 'Photo' }))
    : []
  return {
    id: q.id,
    name: `${q.prenom} ${q.nom}`.trim(),
    vehicle: [`${q.marque} ${q.modele}`.trim(), q.annee].filter(Boolean).join(' · '),
    project: q.typeProjet,
    message: q.message,
    phone: q.telephone,
    email: q.email,
    receivedAt: q.createdAt.toISOString(),
    details,
    photos,
    notes: q.notes,
  }
}

const apptInclude = {
  quoteRequest: { select: { message: true, typeProjet: true, billingAddress: true, billingPostalCode: true, billingCity: true, pennylaneCustomerId: true } },
  realisation: { select: { id: true } },
} as const

type ApptRow = {
  id: string; quoteRequestId: string | null; customerName: string; vehicle: string; customerPhone: string; customerEmail: string | null
  startAt: Date; endAt: Date; durationMinutes: number; notes: string; vehicleNotes: string; workshopStatus: string | null
  vehicleReadyNotifiedAt: Date | null; photosAvant: unknown; photosApres: unknown
  customerAddress: string | null
  pennylaneCustomerId: string | null
  quoteRequest: { message: string; typeProjet: string; billingAddress: string | null; billingPostalCode: string | null; billingCity: string | null; pennylaneCustomerId: string | null } | null
  realisation: { id: string } | null
}

function toAppointment(a: ApptRow): SimpleAppointment {
  return {
    id: a.id,
    quoteRequestId: a.quoteRequestId,
    name: a.customerName,
    vehicle: a.vehicle,
    phone: a.customerPhone,
    email: a.customerEmail ?? '',
    startAt: a.startAt.toISOString(),
    endAt: a.endAt.toISOString(),
    durationMinutes: a.durationMinutes,
    message: a.quoteRequest ? [a.quoteRequest.typeProjet, a.quoteRequest.message].filter(Boolean).join(' — ') : a.vehicleNotes,
    notes: a.notes,
    workshopStatus: a.workshopStatus,
    vehicleReadyNotifiedAt: a.vehicleReadyNotifiedAt?.toISOString() ?? null,
    photosAvant: Array.isArray(a.photosAvant) ? (a.photosAvant as WorkshopPhoto[]) : [],
    photosApres: Array.isArray(a.photosApres) ? (a.photosApres as WorkshopPhoto[]) : [],
    realisationId: a.realisation?.id ?? null,
    address: a.quoteRequest
      ? [a.quoteRequest.billingAddress, [a.quoteRequest.billingPostalCode, a.quoteRequest.billingCity].filter(Boolean).join(' ')].filter(Boolean).join(', ')
      : a.customerAddress ?? '',
    inPennylane: Boolean(a.pennylaneCustomerId || a.quoteRequest?.pennylaneCustomerId),
  }
}

export async function getHomeData() {
  const db = getDb()
  const [leadRows, activeRows] = await Promise.all([
    db.quoteRequest.findMany({
      where: { appointment: null, status: { in: [...LEAD_STATUSES] } },
      orderBy: { createdAt: 'desc' },
      select: leadSelect,
    }),
    db.appointment.findMany({
      where: { status: { in: ACTIVE } },
      orderBy: { startAt: 'asc' },
      include: apptInclude,
    }),
  ])
  const appts = activeRows.map(toAppointment)
  return {
    leads: leadRows.map(toLead),
    appointments: appts.filter((a) => !WORKSHOP_DONE.includes(a.workshopStatus ?? '')),
    toInvoice: appts.filter((a) => WORKSHOP_DONE.includes(a.workshopStatus ?? '')),
  }
}

export async function getLead(id: string): Promise<SimpleLead | null> {
  const q = await getDb().quoteRequest.findUnique({ where: { id }, select: { ...leadSelect, appointment: { select: { id: true } } } })
  if (!q) return null
  return toLead(q)
}

/** Rendez-vous de la demande, s'il existe — pour rediriger vers la fiche RDV au lieu d'afficher une demande déjà planifiée. */
export async function getLeadAppointmentId(quoteRequestId: string): Promise<string | null> {
  const a = await getDb().appointment.findUnique({ where: { quoteRequestId }, select: { id: true } })
  return a?.id ?? null
}

export async function getAppointment(id: string): Promise<(SimpleAppointment & { status: string }) | null> {
  const a = await getDb().appointment.findUnique({ where: { id }, include: apptInclude })
  if (!a) return null
  return { ...toAppointment(a), status: a.status }
}

/** Planning : rendez-vous actifs sur `days` jours à partir d'aujourd'hui. */
export async function getPlanning(from: Date, to: Date): Promise<SimpleAppointment[]> {
  const rows = await getDb().appointment.findMany({
    where: { status: { in: ACTIVE }, startAt: { gte: from, lt: to } },
    orderBy: { startAt: 'asc' },
    include: apptInclude,
  })
  return rows.map(toAppointment)
}

export async function getHistory(limit = 150): Promise<SimpleHistoryItem[]> {
  const db = getDb()
  const [appts, dropped] = await Promise.all([
    db.appointment.findMany({
      where: { status: { in: ['COMPLETED', 'CANCELLED', 'NO_SHOW'] } },
      orderBy: { startAt: 'desc' },
      take: limit,
      select: { id: true, customerName: true, vehicle: true, startAt: true, status: true },
    }),
    db.quoteRequest.findMany({
      where: { status: { in: ['REFUSE', 'ARCHIVE'] }, appointment: null },
      orderBy: { updatedAt: 'desc' },
      take: limit,
      select: { id: true, prenom: true, nom: true, marque: true, modele: true, updatedAt: true },
    }),
  ])
  const label = { COMPLETED: 'Terminé', CANCELLED: 'Annulé', NO_SHOW: 'Absent' } as const
  const items: (SimpleHistoryItem & { sort: number })[] = [
    ...appts.map((a) => ({
      key: `a-${a.id}`, name: a.customerName, vehicle: a.vehicle, date: a.startAt.toISOString(),
      status: label[a.status as keyof typeof label] ?? 'Terminé', href: `/admin/rdv/${a.id}`, sort: a.startAt.getTime(),
    })),
    ...dropped.map((q) => ({
      key: `q-${q.id}`, name: `${q.prenom} ${q.nom}`.trim(), vehicle: `${q.marque} ${q.modele}`.trim(), date: q.updatedAt.toISOString(),
      status: 'Sans suite' as const, href: `/admin/demande/${q.id}`, sort: q.updatedAt.getTime(),
    })),
  ]
  return items.sort((x, y) => y.sort - x.sort).slice(0, limit).map((item) => ({ key: item.key, name: item.name, vehicle: item.vehicle, date: item.date, status: item.status, href: item.href }))
}
