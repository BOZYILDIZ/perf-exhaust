import { getHistory } from "@/lib/simple/data";
import { Page, BackLink, Title } from "@/components/admin/simple/ui";
import HistoryList from "@/components/admin/simple/HistoryList";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const items = await getHistory();
  return (
    <Page>
      <BackLink href="/admin/plus" label="Plus" />
      <Title sub="Dossiers terminés, annulés ou sans suite">Historique</Title>
      <HistoryList items={items} />
    </Page>
  );
}
