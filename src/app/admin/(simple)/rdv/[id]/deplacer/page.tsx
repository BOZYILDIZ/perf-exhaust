import { notFound } from "next/navigation";
import { getAppointment } from "@/lib/simple/data";
import { getDurationOptions } from "@/lib/simple/durations";
import { dayLong, hourLabel } from "@/lib/simple/format";
import { Page, BackLink, Title } from "@/components/admin/simple/ui";
import BookingForm from "@/components/admin/simple/BookingForm";

export const dynamic = "force-dynamic";

export default async function MoveAppointmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [a, durations] = await Promise.all([getAppointment(id), getDurationOptions()]);
  if (!a) notFound();
  const options = durations.some((d) => d.minutes === a.durationMinutes) ? durations : [...durations, { label: `${a.durationMinutes} min`, minutes: a.durationMinutes }];
  return (
    <Page>
      <BackLink href={`/admin/rdv/${id}`} />
      <Title sub={`${a.name} · actuellement ${dayLong(a.startAt).toLowerCase()} à ${hourLabel(a.startAt)}`}>Déplacer le RDV</Title>
      <BookingForm mode="move" appointmentId={id} customerName={a.name} hasEmail={Boolean(a.email)} durations={options} initialDuration={a.durationMinutes} />
    </Page>
  );
}
