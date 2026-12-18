import { NextRequest, NextResponse } from "next/server";
import { guardAdmin } from "@/lib/simple/api-guard";
import { completeIntervention } from "@/lib/agenda/workshop-actions";
import { AppointmentNotFoundError } from "@/lib/agenda/appointments";

type Ctx = { params: Promise<{ id: string }> };

/**
 * « Véhicule terminé » — un seul bouton au lieu des 3 étapes atelier
 * (arrivé / démarré / terminé) : passe directement à TERMINE et envoie le
 * mail « votre véhicule est prêt » si le client a un email (même chemin
 * d'envoi idempotent que l'ancien bouton, voir completeIntervention).
 */
export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const denied = await guardAdmin(req, { write: true });
    if (denied) return denied;
    const { id } = await ctx.params;
    const result = await completeIntervention(id, true);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    if (error instanceof AppointmentNotFoundError) return NextResponse.json({ error: error.message }, { status: 404 });
    console.error("[API/admin/simple/appointments/[id]/finish]", error);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
}
