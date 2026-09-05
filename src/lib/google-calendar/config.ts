/**
 * Configuration de l'intégration Google Calendar (Agenda V2, 2026-09) —
 * uniquement les secrets d'application STATIQUES (Client ID/Secret Google
 * Cloud Console), propres à Vercel. Le reste de l'état de connexion (refresh
 * token, calendarId, curseur de synchro) vit en base — voir
 * connection-repo.ts — pour que Connecter/Déconnecter fonctionne
 * instantanément sans redéploiement. Voir docs/MAINTENANCE.md § "Google
 * Calendar" pour la procédure de configuration complète.
 */
import 'server-only'

export function isGoogleCalendarAppConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CALENDAR_CLIENT_ID && process.env.GOOGLE_CALENDAR_CLIENT_SECRET)
}

/** Ne renvoie jamais les valeurs elles-mêmes — uniquement pour construire les requêtes OAuth côté serveur. */
export function getGoogleCalendarClientCredentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID
  const clientSecret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET
  if (!clientId || !clientSecret) {
    throw new Error('GOOGLE_CALENDAR_CLIENT_ID/SECRET absentes — voir docs/MAINTENANCE.md § "Google Calendar".')
  }
  return { clientId, clientSecret }
}

/**
 * URL de redirection OAuth — DOIT correspondre exactement à une URI
 * enregistrée dans Google Cloud Console. Résolue par environnement Vercel
 * (jamais codée en dur sur un seul domaine) :
 *  - Production : toujours "https://perfexhaust.fr" (domaine stable, jamais VERCEL_URL — qui pointerait vers l'URL de déploiement interne, pas le domaine public).
 *  - Preview/Development : `https://${VERCEL_URL}` (URL unique du déploiement Preview, fournie automatiquement par Vercel — voir
 *    https://vercel.com/docs/environment-variables/system-environment-variables). Chaque Preview a donc SA PROPRE URI de
 *    redirection à ajouter manuellement dans Google Cloud Console — jamais d'ajout automatique, jamais de wildcard.
 *  - Repli local (VERCEL_URL absente, ex. `next dev`) : localhost — ne fonctionnera que si cette URI est elle aussi
 *    enregistrée dans Google Cloud Console, ce qui n'est pas fait par défaut.
 */
export function getGoogleCalendarRedirectUri(): string {
  if (process.env.VERCEL_ENV === 'production') return 'https://perfexhaust.fr/api/admin/google-calendar/oauth/callback'
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}/api/admin/google-calendar/oauth/callback`
  return 'http://localhost:3000/api/admin/google-calendar/oauth/callback'
}

/**
 * Scope minimum nécessaire : accès aux ÉVÉNEMENTS d'un calendrier déjà
 * existant (création/lecture/modification/suppression), jamais le scope
 * "calendar" complet (qui autoriserait aussi la création/suppression de
 * calendriers et la gestion des ACL — hors périmètre de cette intégration).
 */
export const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events'

export const GOOGLE_OAUTH_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
export const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token'
export const GOOGLE_CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3'
