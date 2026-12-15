import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { isDbConfigured } from "@/lib/db";
import { runAutomations } from "@/lib/automation-runner";

export const dynamic = "force-dynamic";

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Déclencheur automatique des rappels de RDV et des demandes d'avis Google
 * (voir src/lib/automation-runner.ts). Appelé toutes les 15 min par
 * .github/workflows/automations.yml avec l'en-tête
 * `Authorization: Bearer <CRON_SECRET>` — même convention que Vercel Cron,
 * donc compatible si un jour le projet passe sur un cron Vercel. Sans
 * CRON_SECRET configuré, la route refuse tout (jamais ouverte par défaut).
 */
export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (!isDbConfigured()) return NextResponse.json({ error: "Base de données non configurée (DATABASE_URL)." }, { status: 503 });
  try {
    const result = await runAutomations();
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("[API/cron/automations]", error);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
}
