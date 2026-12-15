import { notFound, redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { getLead, getLeadAppointmentId } from "@/lib/simple/data";
import { receivedLabel } from "@/lib/simple/format";
import { Page, BackLink, Card, Label, CallButton } from "@/components/admin/simple/ui";
import NotesBox from "@/components/admin/simple/NotesBox";
import LeadActions from "@/components/admin/simple/LeadActions";

export const dynamic = "force-dynamic";

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const appointmentId = await getLeadAppointmentId(id);
  if (appointmentId) redirect(`/admin/rdv/${appointmentId}`);
  const lead = await getLead(id);
  if (!lead) notFound();
  const status = (await getDb().quoteRequest.findUnique({ where: { id }, select: { status: true } }))?.status ?? "";
  const dropped = status === "REFUSE" || status === "ARCHIVE";

  return (
    <Page>
      <BackLink href="/admin" />
      <div className="mb-4 mt-1">
        <div className={`text-[13px] font-semibold ${dropped ? "text-[#9a9a9a]" : "text-[#7fb0ff]"}`}>
          {dropped ? "Classé sans suite" : `À appeler · reçue ${receivedLabel(lead.receivedAt)}`}
        </div>
        <h1 className="font-oswald text-[30px] font-semibold leading-tight">{lead.name}</h1>
        <div className="text-base text-[#d6d6d6]">{lead.vehicle}</div>
      </div>

      <div className="flex flex-col gap-4">
        <CallButton phone={lead.phone} big />

        <Card className="flex flex-col gap-1.5 px-4 py-3.5">
          <Label>Ce qu&apos;il veut</Label>
          {lead.project ? <div className="text-[15px] font-semibold">{lead.project}</div> : null}
          <div className="whitespace-pre-line text-[15px] leading-relaxed">{lead.message}</div>
          {lead.details.length ? <div className="text-[13px] text-[#9a9a9a]">{lead.details.join(" · ")}</div> : null}
          {lead.email ? <div className="text-[13px] text-[#9a9a9a]">{lead.email}</div> : null}
        </Card>

        {lead.photos.length ? (
          <div className="grid grid-cols-3 gap-2">
            {lead.photos.map((p) => (
              <a key={p.url} href={p.url} target="_blank" rel="noopener noreferrer" className="block aspect-square overflow-hidden rounded-xl bg-[#1c1c1c]">
                {/* eslint-disable-next-line @next/next/no-img-element -- photos client sur Vercel Blob, simple vignette */}
                <img src={p.url} alt={p.label} className="h-full w-full object-cover" loading="lazy" />
              </a>
            ))}
          </div>
        ) : null}

        <NotesBox initial={lead.notes} saveUrl={`/api/admin/quote-requests/${lead.id}`} placeholder="Ce qu'on s'est dit au téléphone, prix annoncé…" />
      </div>

      <LeadActions id={lead.id} name={lead.name} dropped={dropped} />
    </Page>
  );
}
