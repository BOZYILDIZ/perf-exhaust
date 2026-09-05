import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { isGoogleCalendarAppConfigured } from "@/lib/google-calendar/config";
import { buildGoogleAuthorizationUrl } from "@/lib/google-calendar/oauth";

const STATE_COOKIE = "pe_google_oauth_state";

/**
 * Démarre la connexion Google Calendar — redirige vers l'écran de
 * consentement Google. `state` (nonce aléatoire, cookie httpOnly courte
 * durée) protège contre un callback OAuth forgé par un tiers (CSRF sur le
 * flux d'autorisation lui-même, distinct du guardOrigin des routes POST).
 */
export async function GET() {
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (!isGoogleCalendarAppConfigured()) {
    return NextResponse.json({ error: "Google Calendar non configuré : GOOGLE_CALENDAR_CLIENT_ID/SECRET absentes." }, { status: 503 });
  }

  const state = randomBytes(24).toString("hex");
  const res = NextResponse.redirect(buildGoogleAuthorizationUrl(state));
  res.cookies.set(STATE_COOKIE, state, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}
