import { NextRequest, NextResponse } from "next/server";
import { guardAdmin } from "@/lib/simple/api-guard";
import { markVehicleReturned } from "@/lib/agenda/workshop-actions";
import { markAppointmentCompleted, AppointmentNotFoundError } from "@/lib/agenda/appointments";
import { getDb } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

/**
 * « Facture faite » — clôture le dossier : véhicule restitué (pose
 * vehicleReturnedAt, d'où part le délai de la demande d'avis Google) puis
 * rendez-vous COMPLETED (il passe dans l'Historique).
 */
export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const denied = await guardAdmin(req, { write: true });
    if (denied) return denied;
    const { id } = await ctx.params;
    const appt = await getDb().appointment.findUnique({ where: { id }, select: { workshopStatus: true } });
    if (!appt) throw new AppointmentNotFoundError();
    if (appt.workshopStatus !== "RESTITUE") await markVehicleReturned(id);
    await markAppointmentCompleted(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof AppointmentNotFoundError) return NextResponse.json({ error: error.message }, { status: 404 });
    console.error("[API/admin/simple/appointments/[id]/invoice-done]", error);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
}
