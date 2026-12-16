import { notFound } from "next/navigation";
import { getAppointment } from "@/lib/simple/data";
import { dayLong, hourLabel, durationLabel } from "@/lib/simple/format";
import { Page, BackLink, Card, Label, CallButton } from "@/components/admin/simple/ui";
import NotesBox from "@/components/admin/simple/NotesBox";
import AppointmentActions from "@/components/admin/simple/AppointmentActions";
import PhotosBlock from "@/components/admin/simple/PhotosBlock";

export const dynamic = "force-dynamic";

const CLOSED_LABEL: Record<string, string> = { COMPLETED: "Terminé et facturé", CANCELLED: "RDV annulé", NO_SHOW: "Client absent" };

export default async function AppointmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await getAppointment(id);
  if (!a) notFound();

  const closed = CLOSED_LABEL[a.status];
  const done = a.workshopStatus === "TERMINE" || a.workshopStatus === "RESTITUE";
  const stage = done ? "invoice" : "todo";
  const badge = closed
    ? closed
    : done
      ? "Terminé — facture à faire"
      : `RDV ${dayLong(a.startAt).toLowerCase()} · ${hourLabel(a.startAt)} · ${durationLabel(a.durationMinutes)}`;

  return (
    <Page>
      <BackLink href={closed ? "/admin/plus/historique" : "/admin"} />
      <div className="mb-4 mt-1">
        <div className={`text-[13px] font-semibold ${closed ? "text-[#9a9a9a]" : done ? "text-[#ffc46b]" : "text-[#7fb0ff]"}`}>{badge}</div>
        <h1 className="font-oswald text-[30px] font-semibold leading-tight">{a.name}</h1>
        <div className="text-base text-[#d6d6d6]">{a.vehicle}</div>
      </div>

      <div className="flex flex-col gap-4">
        <CallButton phone={a.phone} big />
        {a.message ? (
          <Card className="flex flex-col gap-1.5 px-4 py-3.5">
            <Label>Travaux prévus</Label>
            <div className="whitespace-pre-line text-[15px] leading-relaxed">{a.message}</div>
            {a.email ? <div className="text-[13px] text-[#9a9a9a]">{a.email}</div> : null}
          </Card>
        ) : null}
        <NotesBox initial={a.notes} saveUrl={`/api/admin/appointments/${a.id}`} placeholder="Prix annoncé, pièces à commander…" />
        {!closed ? <PhotosBlock appointmentId={a.id} photosAvant={a.photosAvant} photosApres={a.photosApres} /> : null}
      </div>

      {!closed ? (
        <AppointmentActions
          id={a.id}
          name={a.name}
          hasEmail={Boolean(a.email)}
          stage={stage}
          realisationId={a.realisationId}
          inPennylane={a.inPennylane}
          pennylane={{ name: a.name, phone: a.phone, email: a.email, address: a.address, vehicle: a.vehicle, work: a.message }}
        />
      ) : null}
    </Page>
  );
}
