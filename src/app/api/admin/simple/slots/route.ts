import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { guardAdmin } from "@/lib/simple/api-guard";
import { getSlotGrid } from "@/lib/agenda/appointments";

const querySchema = z.object({
  durationMinutes: z.coerce.number().int().positive().max(24 * 60),
  days: z.coerce.number().int().min(1).max(60).default(21),
  excludeAppointmentId: z.string().optional(),
});

/** Grille jour par jour des heures libres ET prises (admin simplifié) — les heures prises sont renvoyées pour être affichées barrées. */
export async function GET(req: NextRequest) {
  try {
    const denied = await guardAdmin(req, { write: false });
    if (denied) return denied;
    const parsed = querySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
    if (!parsed.success) return NextResponse.json({ error: "Paramètres invalides" }, { status: 400 });
    const grid = await getSlotGrid(parsed.data);
    return NextResponse.json({
      days: grid.map((d) => ({
        date: d.date,
        closed: d.closed,
        slots: d.slots.map((s) => ({ startAt: s.startAt.toISOString(), endAt: s.endAt.toISOString(), free: s.free })),
      })),
    });
  } catch (error) {
    console.error("[API/admin/simple/slots]", error);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
}
