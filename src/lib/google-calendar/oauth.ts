import 'server-only'
import {
  getGoogleCalendarClientCredentials,
  getGoogleCalendarRedirectUri,
  GOOGLE_CALENDAR_SCOPE,
  GOOGLE_OAUTH_AUTHORIZE_URL,
  GOOGLE_OAUTH_TOKEN_URL,
} from './config'
import {
  getGoogleCalendarConnection,
  saveGoogleCalendarAccessToken,
} from './connection-repo'

/**
 * Flux OAuth 2.0 "Authorization Code" avec accès hors-ligne (refresh token) —
 * un seul compte Google connecté à la fois (voir GoogleCalendarConnection,
 * singleton). Jamais de scraping/automatisation navigateur/mot de passe
 * Gmail stocké — uniquement l'API officielle Google Calendar v3 + OAuth 2.0.
 */

/** URL vers laquelle rediriger l'admin pour démarrer la connexion (voir /api/admin/google-calendar/connect). */
export function buildGoogleAuthorizationUrl(state: string): string {
  const { clientId } = getGoogleCalendarClientCredentials()
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getGoogleCalendarRedirectUri(),
    response_type: 'code',
    scope: GOOGLE_CALENDAR_SCOPE,
    access_type: 'offline', // requis pour obtenir un refresh_token
    prompt: 'consent', // force le renvoi d'un refresh_token même en cas de ré-autorisation
    state,
  })
  return `${GOOGLE_OAUTH_AUTHORIZE_URL}?${params.toString()}`
}

interface GoogleTokenResponse {
  access_token: string
  refresh_token?: string
  expires_in: number
  token_type: string
  scope: string
}

/** Échange le code d'autorisation reçu sur le callback contre un access_token + refresh_token. */
export async function exchangeGoogleAuthorizationCode(code: string): Promise<GoogleTokenResponse> {
  const { clientId, clientSecret } = getGoogleCalendarClientCredentials()
  const res = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: getGoogleCalendarRedirectUri(),
      grant_type: 'authorization_code',
    }),
  })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`Échec de l'échange du code d'autorisation Google (HTTP ${res.status})${body ? ` : ${body.slice(0, 200)}` : ''}`)
  }
  return res.json()
}

/** Récupère l'adresse email du compte Google connecté — appelé une seule fois juste après l'échange du code. */
export async function fetchGoogleAccountEmail(accessToken: string): Promise<string | null> {
  const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!res.ok) return null
  const data = (await res.json()) as { email?: string }
  return data.email ?? null
}

/**
 * Renvoie un access token valide — réutilise celui en cache (base) s'il
 * n'expire pas dans moins de 2 minutes, sinon le rafraîchit auprès de Google
 * via le refresh token stocké. Lève une erreur explicite si aucune connexion
 * n'existe (voir isGoogleCalendarConnected côté appelant pour éviter d'appeler
 * cette fonction inutilement).
 */
export async function getValidGoogleAccessToken(): Promise<string> {
  const connection = await getGoogleCalendarConnection()
  if (!connection?.refreshToken) {
    throw new Error('Google Calendar non connecté.')
  }

  const now = Date.now()
  const stillValid = connection.accessToken && connection.accessTokenExpiresAt && connection.accessTokenExpiresAt.getTime() - now > 2 * 60_000
  if (stillValid) return connection.accessToken!

  const { clientId, clientSecret } = getGoogleCalendarClientCredentials()
  const res = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: connection.refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
    }),
  })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    // Cas fréquent : refresh_token expiré (7 jours en mode "Test" côté écran
    // de consentement Google) ou révoqué manuellement — jamais la réponse
    // brute Google au-delà d'un court extrait, voir saveGoogleCalendarError.
    throw new Error(`Échec du rafraîchissement du token Google (HTTP ${res.status})${body ? ` : ${body.slice(0, 200)}` : ''}`)
  }
  const data = (await res.json()) as GoogleTokenResponse
  const expiresAt = new Date(now + data.expires_in * 1000)
  await saveGoogleCalendarAccessToken(data.access_token, expiresAt)
  return data.access_token
}
