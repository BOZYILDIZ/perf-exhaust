import { getDb } from "@/lib/db";
import { Page, BackLink, Title, Empty } from "@/components/admin/simple/ui";
import PublishList from "@/components/admin/simple/PublishList";

export const dynamic = "force-dynamic";

export default async function ServicesPage() {
  const rows = await getDb().service.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, title: true, status: true } });
  return (
    <Page>
      <BackLink href="/admin/plus" label="Plus" />
      <Title sub="Les services affichés sur le site">Prestations</Title>
      {rows.length === 0 ? <Empty>Aucune prestation en base — le site affiche la liste par défaut.</Empty> : (
        <PublishList kind="service" items={rows.map((r) => ({ id: r.id, title: r.title, published: r.status === "published", editHref: `/admin/services/${r.id}/edit` }))} />
      )}
    </Page>
  );
}
