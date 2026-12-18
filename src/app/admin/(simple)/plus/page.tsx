import { getDb, isDbConfigured } from "@/lib/db";
import { isPennylaneV2Configured } from "@/lib/pennylane-v2/config";
import { listWorkshopClosures } from "@/lib/agenda/settings";
import { todayParisDateString } from "@/lib/agenda/calendar-range";
import { Page, BackLink, Title } from "@/components/admin/simple/ui";
import MenuList from "@/components/admin/simple/MenuList";
import LogoutButton from "@/components/admin/simple/LogoutButton";

export const dynamic = "force-dynamic";

/** RDV actifs des 7 prochains jours — hors du composant (horloge lue une seule fois par requête). */
function countNextSevenDays(db: ReturnType<typeof getDb>) {
  const now = Date.now();
  return db.appointment.count({ where: { status: { in: ["PENDING", "CONFIRMED"] }, startAt: { gte: new Date(now), lt: new Date(now + 7 * 86400000) } } });
}

export default async function PlusPage() {
  const db = isDbConfigured() ? getDb() : null;
  const today = todayParisDateString();
  const [weekCount, closures, projects, services, faqs] = db
    ? await Promise.all([
        countNextSevenDays(db),
        listWorkshopClosures(),
        db.project.count({ where: { status: "published" } }),
        db.service.count({ where: { status: "published" } }),
        db.fAQItem.count({ where: { status: "published" } }),
      ])
    : [0, [], 0, 0, 0];
  const upcomingClosures = closures.filter((c) => c.endDate >= today).length;

  return (
    <Page>
      <BackLink href="/admin" label="Accueil" />
      <Title>Plus</Title>
      <div className="flex flex-col gap-5">
        <MenuList title="Mon atelier" rows={[
          { href: "/admin/plus/planning", mono: "P", tone: "blue", label: "Planning", hint: "Les 2 prochaines semaines, jour par jour", value: `${weekCount} RDV cette sem.` },
          { href: "/admin/plus/horaires", mono: "H", tone: "blue", label: "Horaires et congés", hint: "Jours, heures, fermetures", value: upcomingClosures ? `${upcomingClosures} congé${upcomingClosures > 1 ? "s" : ""}` : "" },
          { href: "/admin/plus/historique", mono: "C", tone: "blue", label: "Historique clients", hint: "Dossiers terminés, annulés, sans suite" },
        ]} />
        <MenuList title="Mon site" rows={[
          { href: "/admin/plus/realisations", mono: "R", tone: "green", label: "Réalisations", hint: "Les photos de ton travail sur le site", value: `${projects} en ligne` },
          { href: "/admin/plus/prestations", mono: "S", tone: "green", label: "Prestations", hint: "Les services affichés", value: `${services} visibles` },
          { href: "/admin/plus/faq", mono: "?", tone: "green", label: "Questions fréquentes", hint: "La FAQ du site", value: `${faqs} en ligne` },
          { href: "https://perfexhaust.fr", mono: "W", tone: "green", label: "Voir mon site", hint: "perfexhaust.fr", external: true },
        ]} />
        <MenuList title="Compte" rows={[
          { href: "/admin/plus/notifications", mono: "N", tone: "amber", label: "Notifications", hint: "Alerte à chaque nouvelle demande" },
          { href: "/admin/plus/pennylane", mono: "€", tone: "amber", label: "Pennylane", hint: "Clients créés automatiquement", value: isPennylaneV2Configured() ? "Connecté" : "" },
          { href: "/admin/plus/mise-a-jour", mono: "↻", tone: "amber", label: "Mise à jour de l'appli", hint: "Avoir la dernière version" },
          { href: "/admin/tableau-de-bord", mono: "≡", tone: "grey", label: "Interface complète", hint: "L'ancien admin, avec tous les détails" },
        ]} />
        <LogoutButton />
        <div className="text-center text-xs text-[#6f6f6f]">PERF&apos;EXHAUST · version {process.env.APP_VERSION ?? "dev"}</div>
      </div>
    </Page>
  );
}
