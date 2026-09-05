import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { isDbConfigured } from "@/lib/db";
import { pullGoogleCalendarChanges } from "@/lib/google-calendar/sync";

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
 * "Synchroniser maintenant" — déclenchement manuel du pull Google → PERF'EXHAUST
 * (voir src/lib/google-calendar/sync.ts). Aucun cron ne l'appelle pour l'instant.
 */
export async function POST(req: NextRequest) {
  try {
    if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    if (!guardOrigin(req)) return NextResponse.json({ error: "Origine invalide" }, { status: 403 });
    if (!isDbConfigured()) return NextResponse.json({ error: "Base de données non configurée (DATABASE_URL)." }, { status: 503 });

    const result = await pullGoogleCalendarChanges();
    if (!result.ran) return NextResponse.json({ error: "Google Calendar non connecté ou calendrier non configuré." }, { status: 400 });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("[API/admin/google-calendar/sync]", error);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
}
