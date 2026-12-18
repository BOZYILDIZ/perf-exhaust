/**
 * Formatage d'affichage de l'admin simplifié — pur, utilisable côté client
 * comme côté serveur. Toujours en Europe/Paris, jamais le fuseau de
 * l'appareil (un iPhone réglé à l'étranger afficherait sinon de mauvaises heures).
 */
const TZ = 'Europe/Paris'

export function dayShort(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, weekday: 'short' }).format(new Date(iso)).replace('.', '')
}

export function dayNumber(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, day: 'numeric' }).format(new Date(iso))
}

export function dayLong(iso: string): string {
  const s = new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(iso))
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function shortDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, day: 'numeric', month: 'short' }).format(new Date(iso))
}

/** "9h", "13h30" — format parlé, plus lisible que "09:00". */
export function hourLabel(iso: string): string {
  const [h, m] = new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(iso)).split(':')
  return `${Number(h)}h${m === '00' ? '' : m}`
}

export function durationLabel(minutes: number): string {
  if (minutes >= 420) return 'journée'
  if (minutes >= 210 && minutes < 300) return 'demi-journée'
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h} h ${m}` : `${h} h`
}

/** "il y a 2 h", "hier", "le 3 déc." */
export function receivedLabel(iso: string, now: Date = new Date()): string {
  const diffMin = Math.round((now.getTime() - new Date(iso).getTime()) / 60000)
  if (diffMin < 1) return "à l'instant"
  if (diffMin < 60) return `il y a ${diffMin} min`
  if (diffMin < 24 * 60) return `il y a ${Math.floor(diffMin / 60)} h`
  if (diffMin < 48 * 60) return 'hier'
  return `le ${shortDate(iso)}`
}

/** Numéro "0612345678" → lien tel: sans espaces. */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^+0-9]/g, '')}`
}
