import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { isDbConfigured } from "@/lib/db";
import { getGoogleCalendarConnection, saveGoogleCalendarError } from "@/lib/google-calendar/connection-repo";
import { getGoogleCalendar, GoogleCalendarApiError } from "@/lib/google-calendar/client";

function guardOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === req.nextUrl.host;
  } catch {
    return false;
  }
}

/** "Tester la connexion" — un vrai appel API minimal (lecture du calendrier), jamais juste une vérification de présence de token. */
export async function POST(req: NextRequest) {
  try {
    if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    if (!guardOrigin(req)) return NextResponse.json({ error: "Origine invalide" }, { status: 403 });
    if (!isDbConfigured()) return NextResponse.json({ error: "Base de données non configurée (DATABASE_URL)." }, { status: 503 });

    const connection = await getGoogleCalendarConnection();
    if (!connection?.refreshToken) return NextResponse.json({ error: "Google Calendar non connecté." }, { status: 400 });
    if (!connection.calendarId) return NextResponse.json({ error: "Aucun calendrier configuré — renseignez l'ID du calendrier d'abord." }, { status: 400 });

    const calendar = await getGoogleCalendar(connection.calendarId);
    return NextResponse.json({ success: true, calendarId: calendar.id, calendarSummary: calendar.summary });
  } catch (error) {
    const message = error instanceof GoogleCalendarApiError ? error.message : error instanceof Error ? error.message : "Erreur inconnue";
    await saveGoogleCalendarError(message).catch(() => undefined);
    console.error("[API/admin/google-calendar/test]", error);
    return NextResponse.json({ error: "Échec du test de connexion — voir le message d'erreur enregistré." }, { status: 502 });
  }
}
