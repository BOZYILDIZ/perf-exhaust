import { getAgendaSettings, listWorkshopClosures } from "@/lib/agenda/settings";
import { todayParisDateString } from "@/lib/agenda/calendar-range";
import { Page, BackLink, Title } from "@/components/admin/simple/ui";
import HoursEditor from "@/components/admin/simple/HoursEditor";

export const dynamic = "force-dynamic";

export default async function HoursPage() {
  const [settings, closures] = await Promise.all([getAgendaSettings(), listWorkshopClosures()]);
  return (
    <Page>
      <BackLink href="/admin/plus" label="Plus" />
      <Title sub="Ce que toi et les clients pouvez réserver">Horaires et congés</Title>
      <HoursEditor settings={settings} closures={closures} today={todayParisDateString()} />
    </Page>
  );
}
