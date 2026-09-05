/*
  Agenda V2 — fondation Google Calendar (2026-09-05).

  Fichier écrit à la main (mkdir + écriture directe), PAS via
  `prisma migrate dev` — règle absolue depuis l'incident Phase B/C
  (voir 20260809234518_workshop_status_and_license_plate/migration.sql).

  CETTE migration reste NON appliquée. Purement additive : nouvelles colonnes
  nullable/avec défaut sur Appointment (aucun impact sur les lignes
  existantes), nouvelle table singleton GoogleCalendarConnection.

  Objet :
   - Appointment.source ("PERFEXHAUST" | "GOOGLE_EXTERNAL") : origine du
     rendez-vous, réutilise le modèle Appointment existant plutôt qu'un
     second modèle séparé (le moteur de disponibilités ne connaît que des
     intervalles, peu importe leur origine — même principe qu'AgendaBlock).
   - Appointment.googleCalendarEventId (unique) / SyncStatus / UpdatedAt /
     LastError : état de synchro par rendez-vous, jamais de doublon possible
     (contrainte unique), jamais de recherche par titre.
   - GoogleCalendarConnection : état de connexion OAuth (singleton), stocké
     en base plutôt qu'en variable Vercel pour que Connecter/Déconnecter
     fonctionne instantanément sans redéploiement.
*/
-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'PERFEXHAUST',
ADD COLUMN     "googleCalendarEventId" TEXT,
ADD COLUMN     "googleCalendarSyncStatus" TEXT,
ADD COLUMN     "googleCalendarUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "googleCalendarLastError" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Appointment_googleCalendarEventId_key" ON "Appointment"("googleCalendarEventId");

-- CreateTable
CREATE TABLE "GoogleCalendarConnection" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "connectedAccountEmail" TEXT,
    "calendarId" TEXT,
    "calendarName" TEXT,
    "refreshToken" TEXT,
    "accessToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "syncToken" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "connectedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GoogleCalendarConnection_pkey" PRIMARY KEY ("id")
);
