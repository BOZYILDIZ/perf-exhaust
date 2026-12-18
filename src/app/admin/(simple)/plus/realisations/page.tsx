import Link from "next/link";
import { getDb } from "@/lib/db";
import { Page, BackLink, Title, Empty, btn } from "@/components/admin/simple/ui";
import PublishList from "@/components/admin/simple/PublishList";

export const dynamic = "force-dynamic";

export default async function RealisationsPage() {
  const rows = await getDb().project.findMany({
    orderBy: [{ status: "asc" }, { sortOrder: "asc" }, { createdAt: "desc" }],
    select: { id: true, vehicule: true, prestation: true, status: true, imagePrincipale: true, sourceAppointmentId: true },
  });
  return (
    <Page>
      <BackLink href="/admin/plus" label="Plus" />
      <Title sub="Les photos de ton travail sur le site">Réalisations</Title>
      <div className="mb-4"><Link href="/admin/realisations/new" className={btn.blue}>+ Ajouter une réalisation</Link></div>
      <p className="mb-3 text-[13px] text-[#9a9a9a]">Astuce : sur un RDV terminé, « Mettre ce travail sur le site » prépare la réalisation avec tes photos avant / après.</p>
      {rows.length === 0 ? <Empty>Aucune réalisation pour l&apos;instant.</Empty> : (
        <PublishList kind="project" withImage items={rows.map((r) => ({
          id: r.id, title: `${r.vehicule}${r.prestation ? ` — ${r.prestation}` : ""}`, image: r.imagePrincipale,
          published: r.status === "published", editHref: `/admin/realisations/${r.id}/edit`, sub: r.sourceAppointmentId ? "depuis un RDV" : undefined,
        }))} />
      )}
    </Page>
  );
}
