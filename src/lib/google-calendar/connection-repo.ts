import 'server-only'
import { getDb } from '@/lib/db'

const CONNECTION_ID = 'singleton'

export interface GoogleCalendarConnectionState {
  connectedAccountEmail: string | null
  calendarId: string | null
  calendarName: string | null
  refreshToken: string | null
  accessToken: string | null
  accessTokenExpiresAt: Date | null
  syncToken: string | null
  lastSyncedAt: Date | null
  lastError: string | null
  connectedAt: Date | null
}

/** Lecture complète (usage serveur uniquement — inclut les tokens) — ne jamais renvoyer tel quel au frontend. */
export async function getGoogleCalendarConnection(): Promise<GoogleCalendarConnectionState | null> {
  const row = await getDb().googleCalendarConnection.findUnique({ where: { id: CONNECTION_ID } })
  if (!row) return null
  return {
    connectedAccountEmail: row.connectedAccountEmail,
    calendarId: row.calendarId,
    calendarName: row.calendarName,
    refreshToken: row.refreshToken,
    accessToken: row.accessToken,
    accessTokenExpiresAt: row.accessTokenExpiresAt,
    syncToken: row.syncToken,
    lastSyncedAt: row.lastSyncedAt,
    lastError: row.lastError,
    connectedAt: row.connectedAt,
  }
}

/** true si un refresh token est présent — condition suffisante pour tenter un appel API (voir isGoogleCalendarConnected côté UI, qui ne renvoie jamais le token lui-même). */
export async function isGoogleCalendarConnected(): Promise<boolean> {
  const row = await getDb().googleCalendarConnection.findUnique({ where: { id: CONNECTION_ID }, select: { refreshToken: true } })
  return Boolean(row?.refreshToken)
}

/** Appelée une fois par le callback OAuth après échange réussi du code — écrase toute connexion précédente. */
export async function saveGoogleCalendarTokens(input: {
  connectedAccountEmail: string
  refreshToken: string
  accessToken: string
  accessTokenExpiresAt: Date
}): Promise<void> {
  await getDb().googleCalendarConnection.upsert({
    where: { id: CONNECTION_ID },
    create: {
      id: CONNECTION_ID,
      connectedAccountEmail: input.connectedAccountEmail,
      refreshToken: input.refreshToken,
      accessToken: input.accessToken,
      accessTokenExpiresAt: input.accessTokenExpiresAt,
      connectedAt: new Date(),
      lastError: null,
    },
    update: {
      connectedAccountEmail: input.connectedAccountEmail,
      refreshToken: input.refreshToken,
      accessToken: input.accessToken,
      accessTokenExpiresAt: input.accessTokenExpiresAt,
      connectedAt: new Date(),
      lastError: null,
    },
  })
}

/** Rafraîchit uniquement l'access token en cache (après un refresh via oauth.ts) — ne touche jamais au refresh token. */
export async function saveGoogleCalendarAccessToken(accessToken: string, expiresAt: Date): Promise<void> {
  await getDb().googleCalendarConnection.update({
    where: { id: CONNECTION_ID },
    data: { accessToken, accessTokenExpiresAt: expiresAt },
  })
}

/** ID + nom du calendrier dédié — modifiable indépendamment de la connexion OAuth (l'admin peut le renseigner avant ou après "Connecter"). */
export async function saveGoogleCalendarTarget(calendarId: string, calendarName: string | null): Promise<void> {
  await getDb().googleCalendarConnection.upsert({
    where: { id: CONNECTION_ID },
    create: { id: CONNECTION_ID, calendarId, calendarName },
    update: { calendarId, calendarName },
  })
}

export async function saveGoogleCalendarSyncToken(syncToken: string | null): Promise<void> {
  await getDb().googleCalendarConnection.update({ where: { id: CONNECTION_ID }, data: { syncToken, lastSyncedAt: new Date(), lastError: null } })
}

export async function saveGoogleCalendarError(message: string): Promise<void> {
  await getDb().googleCalendarConnection.upsert({
    where: { id: CONNECTION_ID },
    create: { id: CONNECTION_ID, lastError: message },
    update: { lastError: message },
  })
}

/** Déconnexion — efface tokens/curseur, jamais l'historique de synchro déjà écrit sur les Appointment (voir mission § 22 : Appointment reste la source de vérité, jamais perdu). */
export async function clearGoogleCalendarConnection(): Promise<void> {
  await getDb().googleCalendarConnection.upsert({
    where: { id: CONNECTION_ID },
    create: { id: CONNECTION_ID },
    update: {
      connectedAccountEmail: null,
      refreshToken: null,
      accessToken: null,
      accessTokenExpiresAt: null,
      syncToken: null,
      connectedAt: null,
      lastError: null,
    },
  })
}
