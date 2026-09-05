import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { isDbConfigured } from "@/lib/db";
import { saveGoogleCalendarTarget } from "@/lib/google-calendar/connection-repo";

function guardOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === req.nextUrl.host;
  } catch {
    return false;
  }
}

const bodySchema = z.object({
  calendarId: z.string().min(3).max(200),
  calendarName: z.string().max(120).optional(),
});

/** Enregistre l'ID du calendrier Google dédié — indépendant de la connexion OAuth (peut être renseigné avant ou après "Connecter"). */
export async function POST(req: NextRequest) {
  try {
    if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    if (!guardOrigin(req)) return NextResponse.json({ error: "Origine invalide" }, { status: 403 });
    if (!isDbConfigured()) return NextResponse.json({ error: "Base de données non configurée (DATABASE_URL)." }, { status: 503 });

    const parsed = bodySchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Données invalides" }, { status: 400 });

    await saveGoogleCalendarTarget(parsed.data.calendarId.trim(), parsed.data.calendarName?.trim() || null);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[API/admin/google-calendar/target]", error);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
}
