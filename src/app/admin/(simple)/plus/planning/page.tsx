import Link from "next/link";
import { getPlanning } from "@/lib/simple/data";
import { getAgendaSettings, getWorkshopClosureDates } from "@/lib/agenda/settings";
import { addDays, todayParisDateString } from "@/lib/agenda/calendar-range";
import { parisDateString, parisWallTimeToUtc, parisWeekday } from "@/lib/agenda/timezone";
import { dayLong, hourLabel } from "@/lib/simple/format";
import { Page, BackLink, Title } from "@/components/admin/simple/ui";

export const dynamic = "force-dynamic";
const DAYS = 14;

export default async function PlanningPage() {
  const first = todayParisDateString();
  const dates = Array.from({ length: DAYS }, (_, i) => addDays(first, i));
  const [appts, settings, closures] = await Promise.all([
    getPlanning(parisWallTimeToUtc(first, "00:00"), parisWallTimeToUtc(addDays(first, DAYS), "00:00")),
    getAgendaSettings(),
    getWorkshopClosureDates(),
  ]);

  return (
    <Page>
      <BackLink href="/admin/plus" label="Plus" />
      <Title sub="Tous tes RDV des 2 prochaines semaines">Planning</Title>
      <div className="flex flex-col gap-4">
        {dates.map((date) => {
          const noon = parisWallTimeToUtc(date, "12:00");
          const open = settings.weeklyHours[parisWeekday(noon)]?.enabled && !closures.has(date);
          const list = appts.filter((a) => parisDateString(new Date(a.startAt)) === date);
          if (!open && list.length === 0) {
            return closures.has(date) ? (
              <div key={date} className="text-[13px] text-[#9a9a9a]"><span className="font-bold">{dayLong(noon.toISOString())}</span> — fermé (congés)</div>
            ) : null;
          }
          return (
            <div key={date} className="flex flex-col gap-1.5">
              <div className={`text-[13px] font-bold ${list.length ? "" : "text-[#9a9a9a]"}`}>{dayLong(noon.toISOString())}{date === first ? " · aujourd'hui" : ""}</div>
              {list.length === 0 ? <div className="rounded-xl border border-dashed border-[#2a2a2a] px-3.5 py-3 text-[13px] text-[#7a7a7a]">Libre toute la journée</div> : null}
              {list.map((a) => (
                <Link key={a.id} href={`/admin/rdv/${a.id}`} className="flex items-center gap-3 rounded-xl border border-[#242424] bg-[#141414] px-3.5 py-2.5">
                  <span className="w-[70px] flex-shrink-0 font-oswald text-base text-[#a9c9ff]">{hourLabel(a.startAt)}–{hourLabel(a.endAt)}</span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-[15px] font-bold">{a.name}</span>
                    <span className="truncate text-[13px] text-[#9a9a9a]">{a.vehicle}</span>
                  </span>
                </Link>
              ))}
            </div>
          );
        })}
      </div>
    </Page>
  );
}
