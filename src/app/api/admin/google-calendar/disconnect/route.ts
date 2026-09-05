import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { isDbConfigured } from "@/lib/db";
import { clearGoogleCalendarConnection } from "@/lib/google-calendar/connection-repo";

function guardOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === req.nextUrl.host;
  } catch {
    return false;
  }
}

/**
 * Déconnexion — efface uniquement les tokens/curseur de synchro (voir
 * clearGoogleCalendarConnection). N'affecte JAMAIS les Appointment déjà
 * synchronisés : ils restent en base tels quels (mission § 22 — Appointment
 * reste la source de vérité métier, jamais dépendant de Google pour exister).
 */
export async function POST(req: NextRequest) {
  try {
    if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    if (!guardOrigin(req)) return NextResponse.json({ error: "Origine invalide" }, { status: 403 });
    if (!isDbConfigured()) return NextResponse.json({ error: "Base de données non configurée (DATABASE_URL)." }, { status: 503 });

    await clearGoogleCalendarConnection();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[API/admin/google-calendar/disconnect]", error);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
}
