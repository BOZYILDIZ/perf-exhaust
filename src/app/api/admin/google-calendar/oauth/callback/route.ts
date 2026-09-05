import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { isDbConfigured } from "@/lib/db";
import { exchangeGoogleAuthorizationCode, fetchGoogleAccountEmail } from "@/lib/google-calendar/oauth";
import { saveGoogleCalendarTokens, saveGoogleCalendarError } from "@/lib/google-calendar/connection-repo";

const STATE_COOKIE = "pe_google_oauth_state";
const SETTINGS_URL = "/admin/settings";

function redirectToSettings(status: "connected" | "error", message?: string) {
  const url = new URL(SETTINGS_URL, "https://perfexhaust.fr");
  url.searchParams.set("google_calendar", status);
  if (message) url.searchParams.set("google_calendar_message", message.slice(0, 200));
  const res = NextResponse.redirect(url);
  res.cookies.set(STATE_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}

/**
 * Callback OAuth Google — échange le code contre les tokens, les stocke en
 * base (jamais affichés au navigateur, jamais dans l'URL de redirection),
 * puis redirige vers /admin/settings avec un simple statut succès/échec.
 */
export async function GET(req: NextRequest) {
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (!isDbConfigured()) return NextResponse.json({ error: "Base de données non configurée (DATABASE_URL)." }, { status: 503 });

  const url = req.nextUrl;
  const error = url.searchParams.get("error");
  if (error) return redirectToSettings("error", `Google a refusé la connexion (${error}).`);

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const expectedState = req.cookies.get("pe_google_oauth_state")?.value;
  if (!code || !state || !expectedState || state !== expectedState) {
    return redirectToSettings("error", "Requête OAuth invalide ou expirée — réessayez.");
  }

  try {
    const tokens = await exchangeGoogleAuthorizationCode(code);
    if (!tokens.refresh_token) {
      // Se produit si l'écran de consentement a déjà été autorisé sans
      // `prompt=consent` par le passé — buildGoogleAuthorizationUrl force
      // toujours ce paramètre, donc ce cas ne devrait normalement pas
      // arriver, mais on ne suppose jamais silencieusement un token présent.
      return redirectToSettings("error", "Google n'a renvoyé aucun refresh token — réessayez la connexion.");
    }
    const email = await fetchGoogleAccountEmail(tokens.access_token);
    await saveGoogleCalendarTokens({
      connectedAccountEmail: email ?? "compte Google connecté",
      refreshToken: tokens.refresh_token,
      accessToken: tokens.access_token,
      accessTokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
    });
    return redirectToSettings("connected");
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur inconnue";
    console.error("[API/admin/google-calendar/oauth/callback]", err);
    await saveGoogleCalendarError(message).catch(() => undefined);
    return redirectToSettings("error", "Échec de la connexion Google Calendar.");
  }
}
