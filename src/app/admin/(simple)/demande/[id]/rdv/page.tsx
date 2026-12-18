import { notFound, redirect } from "next/navigation";
import { getLead, getLeadAppointmentId } from "@/lib/simple/data";
import { getDurationOptions } from "@/lib/simple/durations";
import { Page, BackLink, Title } from "@/components/admin/simple/ui";
import BookingForm from "@/components/admin/simple/BookingForm";

export const dynamic = "force-dynamic";

export default async function BookLeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const appointmentId = await getLeadAppointmentId(id);
  if (appointmentId) redirect(`/admin/rdv/${appointmentId}`);
  const [lead, durations] = await Promise.all([getLead(id), getDurationOptions()]);
  if (!lead) notFound();
  return (
    <Page>
      <BackLink href={`/admin/demande/${id}`} />
      <Title sub={`${lead.name} · ${lead.vehicle}`}>Fixer le RDV</Title>
      <BookingForm mode="lead" quoteRequestId={id} customerName={lead.name} hasEmail={Boolean(lead.email)} durations={durations} initialDuration={60} />
    </Page>
  );
}
