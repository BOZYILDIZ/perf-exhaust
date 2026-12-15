import Link from "next/link";
import { getDb } from "@/lib/db";
import { Page, BackLink, Title, Empty, btn } from "@/components/admin/simple/ui";
import PublishList from "@/components/admin/simple/PublishList";

export const dynamic = "force-dynamic";

export default async function FaqPage() {
  const rows = await getDb().fAQItem.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, question: true, status: true } });
  return (
    <Page>
      <BackLink href="/admin/plus" label="Plus" />
      <Title sub="La FAQ affichée sur le site">Questions fréquentes</Title>
      <div className="mb-4"><Link href="/admin/faq/new" className={btn.secondary}>+ Ajouter une question</Link></div>
      {rows.length === 0 ? <Empty>Aucune question en base — le site affiche la FAQ par défaut.</Empty> : (
        <PublishList kind="faq" items={rows.map((r) => ({ id: r.id, title: r.question, published: r.status === "published", editHref: `/admin/faq/${r.id}/edit` }))} />
      )}
    </Page>
  );
}
