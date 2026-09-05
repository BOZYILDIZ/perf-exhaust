import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { isDbConfigured } from "@/lib/db";
import { createManualAppointment, AppointmentConflictError } from "@/lib/agenda/appointments";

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
 * Contrat allégé (Agenda V2, 2026-09) — seul `vehicle` est requis. Voir
 * CreateManualAppointmentInput (src/lib/agenda/appointments.ts) pour le
 * raisonnement complet : "l'information principale d'un RDV atelier doit
 * être le véhicule, pas obligatoirement le nom complet du client".
 */
const createSchema = z.object({
  vehicle: z.string().min(1, "Véhicule requis").max(200),
  customerName: z.string().max(200).optional(),
  telephone: z.string().regex(/^[+0-9 .()-]{10,20}$/, "Téléphone invalide").optional().or(z.literal("")),
  email: z.string().email("Email invalide").optional().or(z.literal("")),
  licensePlate: z.string().max(20).optional(),
  prestation: z.string().max(500).optional(),
  notes: z.string().max(2000).optional(),
  startAt: z.string().datetime(),
  durationMinutes: z.number().int().positive().max(24 * 60),
});

/**
 * Création rapide d'un rendez-vous depuis /admin/agenda — client passé au
 * comptoir ou par téléphone, sans demande de devis (voir
 * createManualAppointment). Réutilise le même moteur de disponibilité que
 * la création depuis une demande ; ne bloque jamais sur un échec Pennylane,
 * l'absence d'email, de téléphone ou de nom client.
 */
export async function POST(req: NextRequest) {
  try {
    if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    if (!guardOrigin(req)) return NextResponse.json({ error: "Origine invalide" }, { status: 403 });
    if (!isDbConfigured()) return NextResponse.json({ error: "Base de données non configurée (DATABASE_URL)." }, { status: 503 });

    const parsed = createSchema.safeParse(await req.json());
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return NextResponse.json({ error: `${first.path.join(".")} : ${first.message}` }, { status: 400 });
    }

    const startAt = new Date(parsed.data.startAt);
    if (startAt.getTime() < Date.now()) {
      return NextResponse.json({ error: "Impossible de planifier un rendez-vous dans le passé." }, { status: 400 });
    }

    const created = await createManualAppointment({
      vehicle: parsed.data.vehicle,
      customerName: parsed.data.customerName || null,
      telephone: parsed.data.telephone || null,
      email: parsed.data.email || null,
      licensePlate: parsed.data.licensePlate || null,
      prestation: parsed.data.prestation || null,
      notes: parsed.data.notes,
      startAt,
      durationMinutes: parsed.data.durationMinutes,
    });

    return NextResponse.json({
      success: true,
      appointment: { id: created.id, startAt: created.startAt.toISOString(), endAt: created.endAt.toISOString() },
      emailSent: created.emailSent,
      pennylaneCustomerId: created.pennylaneCustomerId,
    });
  } catch (error) {
    if (error instanceof AppointmentConflictError) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error("[API/admin/appointments/manual POST]", error);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
}
