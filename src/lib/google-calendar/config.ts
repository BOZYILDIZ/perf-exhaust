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

/** URL de redirection OAuth — DOIT correspondre exactement à celle enregistrée dans Google Cloud Console. */
export function getGoogleCalendarRedirectUri(): string {
  return 'https://perfexhaust.fr/api/admin/google-calendar/oauth/callback'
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
