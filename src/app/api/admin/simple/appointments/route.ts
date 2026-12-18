import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { guardAdmin } from "@/lib/simple/api-guard";
import { createManualAppointment, AppointmentConflictError } from "@/lib/agenda/appointments";

/**
 * « + Nouveau RDV » de l'admin simplifié : le strict minimum est un nom (ou
 * prénom), la marque et le modèle. Tout le reste est facultatif — décision
 * produit explicite. Un téléphone ou un email saisi doit quand même être
 * plausible (sinon le client ne recevrait jamais rien).
 */
const schema = z.object({
  name: z.string().trim().min(1, "Il manque un nom").max(120),
  phone: z.string().trim().max(30).regex(/^$|^[+0-9 .()-]{6,30}$/, "Téléphone invalide").optional().default(""),
  email: z.string().trim().max(200).email("Email invalide").optional().or(z.literal("")),
  marque: z.string().trim().min(1, "Il manque la marque").max(60),
  modele: z.string().trim().min(1, "Il manque le modèle").max(80),
  notes: z.string().trim().max(2000).optional().default(""),
  startAt: z.string().datetime(),
  durationMinutes: z.number().int().positive().max(24 * 60),
});

export async function POST(req: NextRequest) {
  try {
    const denied = await guardAdmin(req, { write: true });
    if (denied) return denied;
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    const d = parsed.data;
    const startAt = new Date(d.startAt);
    if (startAt.getTime() < Date.now()) return NextResponse.json({ error: "Cette heure est déjà passée." }, { status: 400 });

    const created = await createManualAppointment({
      prenom: d.name,
      nom: "",
      telephone: d.phone,
      email: d.email || null,
      marque: d.marque,
      modele: d.modele,
      annee: "",
      vehicleNotes: d.notes,
      startAt,
      durationMinutes: d.durationMinutes,
    });
    return NextResponse.json({ success: true, id: created.id, emailSent: created.emailSent });
  } catch (error) {
    if (error instanceof AppointmentConflictError) return NextResponse.json({ error: "Ce créneau est déjà pris — choisis un autre horaire." }, { status: 409 });
    console.error("[API/admin/simple/appointments POST]", error);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
}
