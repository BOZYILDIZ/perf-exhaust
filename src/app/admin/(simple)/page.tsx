import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { isDbConfigured } from "@/lib/db";
import { getHomeData } from "@/lib/simple/data";
import { dayShort, dayNumber, dayLong, hourLabel, durationLabel, receivedLabel } from "@/lib/simple/format";
import { Page, SectionTitle, Count, Card, Empty, CallButton, DateBadge } from "@/components/admin/simple/ui";
import Toast from "@/components/admin/simple/Toast";

export const dynamic = "force-dynamic";

function NewButton({ big = false }: { big?: boolean }) {
  return (
    <Link
      href="/admin/rdv/nouveau"
      aria-label="Ajouter un RDV"
      className={big
        ? "hidden h-11 items-center gap-2 rounded-xl bg-[#1266EA] px-4 text-[15px] font-bold text-white lg:flex"
        : "flex h-11 w-11 items-center justify-center rounded-full bg-[#1266EA] text-white shadow-[0_6px_18px_rgba(18,102,234,.45)]"}
    >
      <Plus size={big ? 18 : 22} strokeWidth={2.5} aria-hidden />
      {big ? "Nouveau RDV" : null}
    </Link>
  );
}

export default async function SimpleHome() {
  if (!isDbConfigured()) {
    return <Page><Empty>Base de données non configurée (DATABASE_URL) — l&apos;atelier ne peut pas encore afficher ses demandes.</Empty></Page>;
  }
  const { leads, appointments, toInvoice } = await getHomeData();
  const now = new Date();

  return (
    <Page wide>
      <header className="flex items-center justify-between gap-3 py-2">
        <div className="flex items-center gap-2.5">
          <Image src="/brand/logo-icon.png" alt="" width={36} height={25} className="h-6 w-auto" />
          <span className="font-oswald text-lg font-bold tracking-wide">PERF&apos;<span className="text-[#1266EA]">EXHAUST</span></span>
        </div>
        <div className="flex items-center gap-2">
          <NewButton big />
          <Link href="/admin/plus" className="flex min-h-[44px] items-center rounded-full border border-[#2a2a2a] bg-[#1a1a1a] px-4 text-sm text-[#cfcfcf]">Plus</Link>
        </div>
      </header>

      <div className="mb-5 mt-3">
        <div className="text-sm text-[#9a9a9a]">{dayLong(now.toISOString())}</div>
        <h1 className="font-oswald text-[30px] font-semibold">Bonjour</h1>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-5">
        <section className="min-w-0">
          <SectionTitle>À appeler <Count n={leads.length} /></SectionTitle>
          <div className="flex flex-col gap-2.5">
            {leads.length === 0 ? <Empty>Personne à rappeler. Tout est à jour.</Empty> : null}
            {leads.map((l) => (
              <Card key={l.id} className="flex items-stretch">
                <Link href={`/admin/demande/${l.id}`} className="flex min-w-0 flex-1 flex-col gap-1 py-3.5 pl-4 pr-1">
                  <span className="flex items-baseline gap-2">
                    <span className="truncate text-[17px] font-bold">{l.name}</span>
                    <span className="flex-shrink-0 text-xs text-[#7fb0ff]">{receivedLabel(l.receivedAt, now)}</span>
                  </span>
                  <span className="truncate text-sm text-[#d6d6d6]">{l.vehicle}</span>
                  <span className="line-clamp-2 text-[13px] text-[#9a9a9a]">{l.project || l.message}</span>
                </Link>
                <CallButton phone={l.phone} name={l.name} />
              </Card>
            ))}
          </div>
        </section>

        <section className="min-w-0">
          <SectionTitle right={<NewButton />}>Mes RDV</SectionTitle>
          <div className="flex flex-col gap-2.5">
            {appointments.length === 0 ? <Empty>Aucun RDV prévu. Touche « + » pour en ajouter un.</Empty> : null}
            {appointments.map((a) => {
              const past = new Date(a.endAt) < now;
              return (
                <Link key={a.id} href={`/admin/rdv/${a.id}`} className="flex items-center gap-3.5 rounded-2xl border border-[#242424] bg-[#141414] p-3">
                  <DateBadge day={dayShort(a.startAt)} num={dayNumber(a.startAt)} tone={past ? "red" : "blue"} />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-base font-bold">{a.name}</span>
                    <span className="truncate text-sm text-[#d6d6d6]">{a.vehicle}</span>
                    <span className="text-[13px] text-[#9a9a9a]">
                      {hourLabel(a.startAt)} · {durationLabel(a.durationMinutes)}
                      {past ? <span className="text-[#ff9a9a]"> · passé, à terminer</span> : null}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="min-w-0">
          <SectionTitle>Terminés — facture à faire</SectionTitle>
          <div className="flex flex-col gap-2.5">
            {toInvoice.length === 0 ? <Empty>Aucune facture en attente.</Empty> : null}
            {toInvoice.map((a) => (
              <Link key={a.id} href={`/admin/rdv/${a.id}`} className="flex items-center justify-between gap-2.5 rounded-2xl border border-[#3a2a10] bg-[#141414] px-4 py-3.5">
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-base font-bold">{a.name}</span>
                  <span className="truncate text-[13px] text-[#9a9a9a]">{a.vehicle}</span>
                </span>
                <span className="flex-shrink-0 rounded-full bg-[#3a2a10] px-3 py-1.5 text-xs font-semibold text-[#ffc46b]">Facture</span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <Suspense fallback={null}><Toast /></Suspense>
    </Page>
  );
}
