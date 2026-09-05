import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { isDbConfigured } from "@/lib/db";
import { getGoogleCalendarConnection } from "@/lib/google-calendar/connection-repo";
import { isGoogleCalendarAppConfigured } from "@/lib/google-calendar/config";

/** État de connexion pour l'UI /admin/settings — ne renvoie JAMAIS refreshToken/accessToken. */
export async function GET() {
  try {
    if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    if (!isDbConfigured()) return NextResponse.json({ error: "Base de données non configurée (DATABASE_URL)." }, { status: 503 });

    const connection = await getGoogleCalendarConnection();
    return NextResponse.json({
      appConfigured: isGoogleCalendarAppConfigured(),
      connected: Boolean(connection?.refreshToken),
      connectedAccountEmail: connection?.connectedAccountEmail ?? null,
      calendarId: connection?.calendarId ?? null,
      calendarName: connection?.calendarName ?? null,
      lastSyncedAt: connection?.lastSyncedAt ? connection.lastSyncedAt.toISOString() : null,
      lastError: connection?.lastError ?? null,
      connectedAt: connection?.connectedAt ? connection.connectedAt.toISOString() : null,
    });
  } catch (error) {
    console.error("[API/admin/google-calendar/status]", error);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
}
