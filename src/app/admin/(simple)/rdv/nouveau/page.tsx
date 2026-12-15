import { getDurationOptions } from "@/lib/simple/durations";
import { Page, BackLink, Title } from "@/components/admin/simple/ui";
import NewAppointmentForm from "@/components/admin/simple/NewAppointmentForm";

export const dynamic = "force-dynamic";

export default async function NewAppointmentPage() {
  const durations = await getDurationOptions();
  return (
    <Page>
      <BackLink href="/admin" label="Annuler" />
      <Title sub="Un nom et la voiture suffisent. Le reste est facultatif.">Nouveau RDV</Title>
      <NewAppointmentForm durations={durations} />
    </Page>
  );
}
