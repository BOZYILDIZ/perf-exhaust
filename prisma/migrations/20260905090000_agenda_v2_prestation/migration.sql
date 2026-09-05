/*
  Agenda V2 — formulaire atelier rapide (2026-09-05).

  Fichier écrit à la main (mkdir + écriture directe), PAS via
  `prisma migrate dev` — règle absolue depuis l'incident Phase B/C.

  CETTE migration reste NON appliquée. Purement additive : une colonne avec
  valeur par défaut, aucun impact sur les lignes existantes.

  Objet : Appointment.prestation — motif/prestation client-facing (ex.
  "Ligne inox"), distinct de `notes` (strictement interne). Sert de source
  au titre/description de l'événement Google Calendar (Phase D/E) — jamais
  `notes`, qui ne doit jamais fuiter dans un calendrier externe.
*/
-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "prestation" TEXT NOT NULL DEFAULT '';
